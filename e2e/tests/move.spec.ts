import { LoginPage, MoveDialog } from '../pages';
import {
  ADMIN,
  ALICE,
  BOB,
  ERIN,
  HENRY,
  IRIS,
  ORG,
  SOPHIE,
} from '../support/accounts';
import { roleOn } from '../support/api';
import { HUMAN_RESOURCES, uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

/**
 * Move to…, on a list's selection (#417). The entries moved are the test's own, created in its
 * tenant's organization and moved into Human Resources or into an organization of the tenant:
 * the seeded branches, which the scope cases read whole, are only looked at.
 */
test.describe('LIST Move to… on a selection', () => {
  test('LIST-17 admin moves two accounts selected to Human Resources', async ({
    page,
    directory,
    tenant,
  }) => {
    const lastName = `Move${uniquePart()}`;
    const carol = await directory.createUser({
      org: tenant.org,
      prefix: 'carol',
      lastName,
    });
    const dave = await directory.createUser({
      org: tenant.org,
      prefix: 'dave',
      lastName,
    });
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(2);
    await list.selectAll.check();
    await list.bulkBar.getByRole('button', { name: 'Move to…' }).click();

    const move = new MoveDialog(page);
    await move.expectOpen('Move 2 entries');
    await expect(move.confirmButton).toHaveText('Move 2 entries');
    await move.moveInto(HUMAN_RESOURCES.path);
    await app.expectToast('2 entries moved to Human Resources');
    await expect(move.dialog).toBeHidden();
    await expect(list.bulkBar).toBeHidden();

    // The list is read again: both read their new Department path.
    for (const user of [carol, dave]) {
      await expect(list.cells(user.uid).nth(4)).toHaveText(
        HUMAN_RESOURCES.path
      );
      expect(await directory.values(user.dn, 'twakeDepartmentLink')).toEqual([
        HUMAN_RESOURCES.dn,
      ]);
      expect(await directory.values(user.dn, 'twakeDepartmentPath')).toEqual([
        HUMAN_RESOURCES.path,
      ]);
    }
  });

  test('LIST-18 a local administrator is offered only the organizations they write', async ({
    page,
  }) => {
    // Only looked at: nothing is moved out of Sales.
    const app = await new LoginPage(page).loginAs(SOPHIE, 'users');
    const list = app.list();
    // Alice of Sales / France and Bob of Sales / Germany, found by one search: another search
    // would clear the selection.
    await list.search('Sales', 'Department path');
    await list.rowCheckbox(ALICE.uid).check();
    await list.rowCheckbox(BOB.uid).check();
    await list.bulkBar.getByRole('button', { name: 'Move to…' }).click();

    const move = new MoveDialog(page);
    await move.expectOpen('Move 2 entries');
    // The transit branch is no choice: an entry goes there by Hand over.
    await expect(move.targets()).toHaveText([
      'Sales',
      'Sales / France',
      'Sales / Germany',
    ]);
    await move.cancelButton.click();
    await expect(move.dialog).toBeHidden();
  });

  test('LIST-19 a group selected moves the same way, as its organization’s administrator', async ({
    page,
    directory,
    tenant,
  }) => {
    const unit = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Unit',
    });
    const group = await directory.createGroup({ org: tenant.org });
    const app = await new LoginPage(page).loginAs(tenant.admin, 'groups');
    const list = app.list();
    await list.search(group.cn);
    await list.rowCheckbox(group.cn).check();
    await list.bulkBar.getByRole('button', { name: 'Move to…' }).click();

    const move = new MoveDialog(page);
    await move.expectOpen('Move 1 entry');
    // The tenant's organization first, then what it holds, whatever else it
    // may come to hold: nothing outside it.
    const paths = await move.targets().allTextContents();
    expect(paths[0]).toBe(tenant.org.path);
    expect(paths).toContain(unit.path);
    for (const path of paths)
      expect(path.startsWith(tenant.org.path), path).toBe(true);
    await move.moveInto(unit.path);
    await app.expectToast(`1 entry moved to ${unit.path}`);
    await expect(move.dialog).toBeHidden();
    expect(await directory.values(group.dn, 'twakeDepartmentLink')).toEqual([
      unit.dn,
    ]);
    expect(await directory.values(group.dn, 'twakeDepartmentPath')).toEqual([
      unit.path,
    ]);
  });

  for (const [persona, role] of [
    [HENRY, 'helpdesk'],
    [IRIS, 'reader'],
  ] as const)
    test(`LIST-20 ${persona.uid}, ${role} of Human Resources, is not offered Move to…`, async ({
      page,
    }) => {
      const app = await new LoginPage(page).loginAs(persona, 'users');
      // The roles from ldap-rest 2.10.0; on the floor of the range, they hold nothing
      test.skip(
        (await roleOn(page, ORG.humanResources)) !== role,
        `no ${role} role on this server`
      );
      const list = app.list();
      await list.search(ERIN.uid, 'Identifier');
      await list.rowCheckbox(ERIN.uid).check();
      // The helpdesk sets passwords, a selection's included (#412): nothing else.
      await expect(list.bulkBar.getByRole('button')).toHaveText([
        'Export selection',
        ...(role === 'helpdesk' ? ['Reset passwords…'] : []),
      ]);
    });
});
