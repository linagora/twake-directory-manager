import { LoginPage, OrganizationMoveDialog, RenameDialog } from '../pages';
import { ADMIN, ALICE, ORG } from '../support/accounts';
import { uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

/**
 * Rename… of an account and of a group, Move… of an organization (#410). Every entry renamed or
 * moved is the test's own, and an organization moves within the test's tenant: the seeded
 * branches, which the scope cases read whole, are only looked at.
 */
test.describe('USER Rename an account', () => {
  test('USER-19 admin renames an account: its card opens at the new identifier, it keeps its groups and signs in with it', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser({ prefix: 'feat' });
    const group = await directory.createGroup({ members: [user] });
    const renamed = `feat.${uniquePart()}`;
    const renamedDn = directory.trackUser(renamed);
    const app = await new LoginPage(page).loginAs(ADMIN);
    const card = await app.openEntry(`users/${user.uid}`);
    await card.perform('Rename…');

    const dialog = new RenameDialog(page);
    await dialog.expectOpen(`Rename ${user.displayName}`);
    await expect(dialog.field).toHaveValue(user.uid);
    await expect(dialog.field).toHaveAccessibleName('New identifier');
    await expect(dialog.today).toHaveText(`Today: ${user.uid}`);
    await expect(dialog.dialog).toContainText(
      `${user.displayName} will sign in with the new identifier. Groups, delegations and department stay as they are.`
    );
    await dialog.renameTo(renamed);
    await app.expectToast(`${user.uid} is now ${renamed}`);
    await expect(dialog.dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`#/users/${renamed}$`));
    const entry = app.entry();
    await entry.expectIdentifier(renamed);
    await expect(
      entry.related('Groups').getByRole('link', { name: group.cn })
    ).toBeVisible();

    expect(await directory.exists(user.dn)).toBe(false);
    expect(await directory.values(group.dn, 'member')).toContain(renamedDn);
    expect(await directory.values(group.dn, 'member')).not.toContain(user.dn);
    expect(await directory.binds(renamedDn, user.password)).toBe(true);
  });

  test('USER-20 renaming an account to a taken identifier is refused under the field, nothing changed', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser({ prefix: 'feat' });
    const app = await new LoginPage(page).loginAs(ADMIN);
    const card = await app.openEntry(`users/${user.uid}`);
    await card.perform('Rename…');

    const dialog = new RenameDialog(page);
    await dialog.expectOpen(`Rename ${user.displayName}`);
    await dialog.renameTo(ALICE.uid);
    await expect(dialog.error).toHaveText(`${ALICE.uid} is already taken`);
    await expect(dialog.field).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.dialog).toBeVisible();
    await dialog.cancelButton.click();
    await expect(dialog.dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`#/users/${user.uid}$`));
    expect(await directory.exists(user.dn)).toBe(true);
    expect(await directory.values(ALICE.dn, 'uid')).toEqual([ALICE.uid]);
  });
});

test.describe('GROUP Rename a group', () => {
  test('GROUP-17 admin renames a group: its members and owners are unchanged, and its members still list it', async ({
    page,
    directory,
  }) => {
    const member = await directory.createUser({ prefix: 'member' });
    const owner = await directory.createUser({ prefix: 'owner' });
    const group = await directory.createGroup({
      prefix: 'feat',
      members: [member],
      owners: [owner],
    });
    const renamed = `feat-list-${uniquePart()}`;
    const renamedDn = directory.trackGroup(renamed);
    const app = await new LoginPage(page).loginAs(ADMIN);
    const card = await app.openEntry(`groups/${group.cn}`);
    await card.perform('Rename…');

    const dialog = new RenameDialog(page);
    await dialog.expectOpen(`Rename ${group.cn}`);
    await expect(dialog.field).toHaveAccessibleName('New name');
    await dialog.renameTo(renamed);
    await app.expectToast(`${group.cn} is now ${renamed}`);
    await expect(page).toHaveURL(new RegExp(`#/groups/${renamed}$`));

    expect(await directory.exists(group.dn)).toBe(false);
    expect(await directory.values(renamedDn, 'member')).toEqual([member.dn]);
    expect(await directory.values(renamedDn, 'owner')).toEqual([owner.dn]);
    const memberCard = await app.openEntry(`users/${member.uid}`);
    await expect(
      memberCard.related('Groups').getByRole('link', { name: renamed })
    ).toBeVisible();
  });
});

test.describe('ORG Move an organization', () => {
  test('ORG-13 admin moves an organization under another: the tree shows it there, its people read the new Department path', async ({
    page,
    directory,
    tenant,
  }) => {
    const moved = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Moved',
    });
    const into = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Into',
    });
    const person = await directory.createUser({ org: moved });
    const movedDn = `ou=${moved.name},${into.dn}`;
    directory.track(movedDn);
    const app = await new LoginPage(page).loginAs(ADMIN);
    const organizations = await app.openOrganizations(moved.dn);
    await expect(organizations.card.heading).toHaveText(moved.name);
    await organizations.card.perform('Move…');

    const dialog = new OrganizationMoveDialog(page);
    await dialog.expectOpen(`Move ${moved.path}`);
    await expect(dialog.dialog).toContainText(
      'Its people, groups and sub-organizations move with it, and their Department path follows.'
    );
    await dialog.moveUnder(into.path);
    await app.expectToast(`${moved.path} moved under ${into.path}`);
    await expect(dialog.dialog).toBeHidden();
    // Its new address, as the server writes its DN.
    await expect(page).toHaveURL(
      new RegExp(
        `#/organizations/${escapeRegExp(encodeURIComponent(`ou=${moved.name},`))}` +
          `(%20)*${escapeRegExp(encodeURIComponent(`ou=${into.name},`))}`,
        'i'
      )
    );
    await expect(organizations.selected).toHaveText(moved.name);
    await expect(organizations.children(into.name)).toContainText([moved.name]);

    const path = `${into.path} / ${moved.name}`;
    expect(await directory.exists(moved.dn)).toBe(false);
    expect(await directory.values(movedDn, 'twakeDepartmentPath')).toEqual([
      path,
    ]);
    expect(
      (await directory.values(person.dn, 'twakeDepartmentLink')).map(comparable)
    ).toEqual([comparable(movedDn)]);
    expect(await directory.values(person.dn, 'twakeDepartmentPath')).toEqual([
      path,
    ]);
    const personCard = await app.openEntry(`users/${person.uid}`);
    await expect(personCard.detail('Department path')).toHaveText(path);
  });

  test('ORG-14 a local administrator cannot move their own organization, and moves a sub-organization only among theirs', async ({
    page,
    directory,
    tenant,
  }) => {
    const sub = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Sub',
    });
    const sibling = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Sibling',
    });
    await directory.createOrganization({ parent: sub.dn, name: 'Below' });
    const app = await new LoginPage(page).loginAs(tenant.admin);

    // Their own organization: changed from above, as Delete.
    const organizations = await app.openOrganizations(tenant.org.dn);
    await expect(organizations.card.heading).toHaveText(tenant.org.name);
    await expect(organizations.card.action('Move…')).toHaveCount(0);

    // A sub-organization: offered only the other organizations of theirs,
    // not itself, what lies below it, nor where it stands.
    await app.openOrganizations(sub.dn);
    await expect(organizations.card.heading).toHaveText(sub.name);
    await organizations.card.perform('Move…');
    const dialog = new OrganizationMoveDialog(page);
    await dialog.expectOpen(`Move ${sub.path}`);
    await expect(dialog.targets()).toHaveText([sibling.path]);
    await dialog.cancelButton.click();
    await expect(dialog.dialog).toBeHidden();
    expect(await directory.exists(sub.dn)).toBe(true);
  });

  test('ORG-15 the root organization has no Move', async ({ page }) => {
    const app = await new LoginPage(page).loginAs(ADMIN);
    const organizations = await app.openOrganizations(ORG.root);
    await expect(organizations.card.heading).toBeVisible();
    await expect(organizations.card.action('Move…')).toHaveCount(0);
  });
});

/** A DN as the directory compares it: case and blanks after commas aside */
function comparable(dn: string): string {
  return dn.toLowerCase().replace(/,\s+/g, ',');
}

/** A text matched as itself in a regular expression */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
