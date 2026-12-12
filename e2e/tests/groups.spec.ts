import { readFileSync } from 'node:fs';

import { type Download } from '@playwright/test';

import { AddToGroupsDialog, ConfirmDialog, LoginPage } from '../pages';
import {
  ADMIN,
  CAROL,
  DAVE,
  ERIC,
  ERIN,
  FRANK,
  ALICE,
  SOPHIE,
  ORG,
} from '../support/accounts';
import {
  callApi,
  deletionOutcome,
  serverDelegatesGroups,
} from '../support/api';
import { uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

/** The text of a file the page handed to the browser. */
async function readDownload(download: Download): Promise<string> {
  return readFileSync(await download.path(), 'utf8');
}

test.describe('GROUP groups', () => {
  test('GROUP-01 group card and members', async ({ page }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    await app.list().search('sales');
    await app.list().open('sales-team');

    const card = app.entry();
    await card.expectName('sales-team');
    await expect(card.detail('Name')).toHaveText('sales-team');
    await expect(card.detail('Description')).toHaveText('The sales force');
    await expect(card.detail('Email')).toHaveText('sales@example.com');
    await expect(card.detail('Group type')).toHaveText('Shared mailbox');
    await expect(card.emptyField('List type')).toHaveCount(1);
    await expect(card.detail('Department path').getByRole('link')).toHaveText(
      'Sales'
    );
    await expect(card.relatedLinks('Members')).toHaveText([
      'sophie.martin',
      'alice',
      'bob',
    ]);

    await card.relatedLinks('Members').filter({ hasText: 'bob' }).click();
    await app.entry().expectName('Bob Schneider');
  });

  test('GROUP-02 create a group', async ({ page, directory, tenant }) => {
    const cn = `qa-list-${uniquePart()}`;
    directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    const creations: string[] = [];
    page.on('request', request => {
      if (
        request.method() === 'POST' &&
        request.url().includes('/api/v1/ldap/groups')
      )
        creations.push(request.url());
    });

    await app.list().newButton.click();
    const form = app.form();
    await form.expectOpen('New group');
    await form.fill('Name', 'qa..x');
    await form.fill('Email', `${cn}@lists.example.com`);
    await form.pick('Department', tenant.org.name.slice(0, 6), tenant.org.path);
    await form.submit();
    await expect(form.error('Name')).toBeVisible();
    expect(creations).toEqual([]);

    await form.fill('Name', cn);
    await form.fill('Description', 'QA');
    await form.select('List type', 'Members only');
    await form.select('Group type', 'Distribution list');
    await form.submit();

    await app.expectToast(`${cn} created`);
    const card = app.entry();
    await card.expectName(cn);
    await expect(card.detail('Description')).toHaveText('QA');
    await expect(card.detail('Email')).toHaveText(`${cn}@lists.example.com`);
    await expect(card.detail('List type')).toHaveText('Members only');
    await expect(card.detail('Group type')).toHaveText('Distribution list');
    await expect(card.detail('Department path')).toHaveText(tenant.org.path);

    await app.openList('Groups');
    await app.list().search(cn.slice(0, 11));
    await expect(app.list().row(cn)).toBeVisible();
  });

  test('GROUP-03 add and remove members', async ({ page, directory }) => {
    const group = await directory.createGroup({ members: [CAROL, FRANK] });
    // Two accounts of one surname: a search names them both, and nothing else.
    const { lastName, users } = await directory.createUsers(2);
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const card = app.entry();

    await card.action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${group.cn}`);
    await expect(form.tokens('Members')).toHaveText(['carol', 'frank']);
    await expect(
      form.token('Members', 'carol').locator('span')
    ).toHaveAttribute('title', CAROL.dn);
    await expect(await form.field('Members')).toHaveAttribute(
      'placeholder',
      'Type 3 characters of a name, an email address or an employee ID'
    );

    await form.type('Members', 'dave@');
    await expect(form.options('Members')).toHaveText([
      'Dave Okafor <dave@example.com>',
    ]);
    await (await form.field('Members')).press('Enter');
    await expect(form.tokens('Members')).toHaveCount(3);

    // One search takes several members: after a choice the list stays, and
    // the next one is an Enter away, the box keeping the text typed.
    await form.type('Members', lastName);
    await expect(form.options('Members')).toHaveCount(2);
    const box = await form.field('Members');
    await box.press('Enter');
    await expect(form.tokens('Members')).toHaveCount(4);
    await expect(form.suggestions('Members')).toBeVisible();
    await expect(box).toHaveValue(lastName);
    await box.press('Enter');
    await expect(form.tokens('Members')).toHaveCount(5);
    // That search had nothing left: the box is given back.
    await expect(box).toHaveValue('');
    await expect(form.suggestions('Members')).toBeHidden();

    await form.type('Members', 'sal');
    await expect(
      form
        .options('Members')
        .filter({ hasText: 'sales-team <sales@example.com>' })
    ).toBeVisible();
    await form.type('Members', 'DAVE@');
    await expect(form.suggestions('Members')).toBeVisible();
    await expect(
      form.options('Members').filter({ hasText: 'dave@example.com' })
    ).toHaveCount(0);

    await form.type('Members', ERIN.dn);
    await expect(form.suggestions('Members')).toContainText(
      'Press Enter to add this DN'
    );
    await (await form.field('Members')).press('Enter');
    await expect(
      form.tokens('Members').filter({ hasText: 'erin' })
    ).toBeVisible();

    await form.removeToken('Members', 'frank');
    await form.submit();
    await app.expectToast('Saved');
    // The order the two accounts came in the search is the server's, so
    // each is looked for on its own.
    const members = card.relatedLinks('Members');
    await expect(members).toHaveCount(5);
    for (const name of ['carol', 'dave', 'erin', users[0].uid, users[1].uid])
      await expect(members.filter({ hasText: name })).toHaveCount(1);
    expect((await directory.values(group.dn, 'member')).sort()).toEqual(
      [CAROL.dn, DAVE.dn, ERIN.dn, ...users.map(user => user.dn)].sort()
    );

    await card.relatedLinks('Members').filter({ hasText: 'dave' }).click();
    await app.entry().expectName('Dave Okafor');
    await expect(
      app.entry().relatedLinks('Groups').filter({ hasText: group.cn })
    ).toBeVisible();
  });

  test('GROUP-04 edit and delete a group', async ({ page, directory }) => {
    const member = await directory.createUser();
    const group = await directory.createGroup({ members: [member] });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const card = app.entry();

    await card.action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${group.cn}`);
    await expect(form.dialog.getByLabel(/^Name( \*)?$/)).toHaveCount(0);
    await form.fill('Description', 'Changed');
    await form.submit();
    await app.expectToast('Saved');
    await expect(card.detail('Description')).toHaveText('Changed');

    const confirm = new ConfirmDialog(page);
    await card.perform('Delete');
    await confirm.expectOpen(`Delete ${group.cn}?`);
    await expect(confirm.paragraphs).toHaveText([
      'Its 1 member stays in the directory; only the group goes.',
      await deletionOutcome(page),
    ]);
    await expect(confirm.confirmButton).toHaveText('Delete group');
    await confirm.confirm();
    await app.expectToast('Deleted');
    await expect(app.mainHeading).toHaveText('Groups');
    await app.list().search(group.cn);
    await expect(app.list().emptyState).toHaveText(
      'No entry matches this search'
    );
    expect(await directory.exists(group.dn)).toBe(false);
    expect(await directory.exists(member.dn)).toBe(true);
  });

  test("GROUP-05 a local administrator's groups", async ({
    page,
    directory,
    tenant,
  }) => {
    const france = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'France',
    });
    const cn = `sales-fr-${uniquePart()}`;
    directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(tenant.admin, 'groups');

    await app.list().newButton.click();
    const form = app.form();
    await form.expectOpen('New group');
    await form.type('Department', 'Eng');
    await expect(form.suggestions('Department')).toBeVisible();
    await expect(form.options('Department')).toHaveCount(0);
    await form.fill('Name', cn);
    await form.fill('Email', `${cn}@example.com`);
    await form.pick('Department', 'Fra', france.path);
    await form.submit();

    await app.expectToast(`${cn} created`);
    await app.entry().expectName(cn);
    await app.openList('Groups');
    await app.list().search(cn);
    await expect(app.list().row(cn)).toBeVisible();
  });

  test('GROUP-06 owners: chosen by search, saved, named on the card', async ({
    page,
    directory,
  }) => {
    const group = await directory.createGroup({ members: [ERIC] });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const card = app.entry();

    await card.action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${group.cn}`);
    await form.pick('Owners', 'eric.', 'eric.dubois');
    await form.submit();
    await app.expectToast('Saved');

    const owner = card
      .detail('Owners')
      .getByRole('link', { name: 'eric.dubois' });
    await expect(owner).toBeVisible();
    await expect(owner).toHaveAttribute('title', ERIC.dn);
    await owner.click();
    await app.entry().expectName('Eric Dubois');
    await page.goBack();

    await card.action('Edit').click();
    await form.expectOpen(`Edit — ${group.cn}`);
    await expect(form.tokens('Owners')).toHaveText(['eric.dubois']);
    await form.removeToken('Owners', 'eric.dubois');
    await form.submit();
    await app.expectToast('Saved');
    await expect(card.emptyField('Owners')).toHaveCount(1);
    expect(await directory.values(group.dn, 'owner')).toEqual([]);
  });

  test('GROUP-07 unknown member: refused by name; external address', async ({
    page,
    directory,
  }) => {
    const group = await directory.createGroup({ members: [CAROL] });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const config = await callApi(page, 'GET', '/api/v1/config');
    const features = JSON.stringify(
      (config.body as { features?: unknown }).features ?? {}
    );
    const external = features.includes('externalUsersInGroups');

    await app.entry().action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${group.cn}`);
    const nobody = 'uid=nobody,ou=users,dc=example,dc=com';
    await form.type('Members', nobody);
    await (await form.field('Members')).press('Enter');
    await form.submit();
    // a refusal the console has no words for keeps the server's (#126)
    await app.expectToast(
      `The server refused: Member ${nobody} not found`,
      true
    );
    await expect(form.dialog).toBeVisible();

    await form.removeToken('Members', 'nobody');
    await form.type('Members', 'someone@partner.org');
    if (external) {
      await expect(form.suggestions('Members')).toContainText(
        'Add someone@partner.org as an external member'
      );
      await form.type('Members', 'ghost@example.com');
      await expect(form.suggestions('Members')).toContainText(
        'example.com is a domain of this directory: choose the account instead'
      );
    } else {
      await expect(form.suggestions('Members')).toContainText(
        'No entry matches this search'
      );
      await expect(form.options('Members')).toHaveCount(0);
      await form.type('Members', 'ghost@example.com');
      await expect(form.options('Members')).toHaveCount(0);
    }
    expect(await directory.values(group.dn, 'member')).toEqual([CAROL.dn]);
  });

  test("GROUP-08 a shared mailbox's member search", async ({
    page,
    directory,
  }) => {
    const group = await directory.createGroup({
      mailboxType: 'teamMailbox',
      mail: `team-${uniquePart()}@example.com`,
      members: [ALICE],
    });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const config = await callApi(page, 'GET', '/api/v1/config');
    const james = JSON.stringify(
      (config.body as { features?: unknown }).features ?? {}
    ).includes('"james"');
    await expect(app.entry().detail('Group type')).toHaveText('Shared mailbox');

    await app.entry().action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${group.cn}`);
    await form.type('Members', 'all-staff');
    await expect(
      form
        .options('Members')
        .filter({ hasText: 'all-staff <all-staff@lists.example.com>' })
    ).toBeVisible();
    await form.type('Members', 'erin@');
    await expect(
      form.options('Members').filter({ hasText: 'erin@example.com' })
    ).toBeVisible();

    await form.fill(
      'Email',
      group.mail?.replace('@example.com', '@lists.example.com') ?? ''
    );
    await form.type('Members', 'erin@');
    if (james) {
      await expect(form.dialog).toContainText(
        'A shared mailbox at lists.example.com only takes accounts of lists.example.com'
      );
    } else {
      await expect(
        form.options('Members').filter({ hasText: 'erin@example.com' })
      ).toBeVisible();
    }
  });

  test('GROUP-09 members managed from the group card', async ({
    page,
    directory,
  }) => {
    // The whole form was the only way to add or remove one (#168)
    const leaving = await directory.createUser();
    const staying = await directory.createUser();
    const joining = await directory.createUser();
    const group = await directory.createGroup({ members: [leaving, staying] });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const card = app.entry();
    const members = card.related('Members');
    await expect(members.getByRole('heading')).toHaveText('Members (2)');

    // the × takes a member out at once
    await members
      .getByRole('button', { name: `Remove ${leaving.uid} from ${group.cn}` })
      .click();
    await app.expectToast(`${leaving.uid} removed from ${group.cn}`);
    await expect(members.getByRole('heading')).toHaveText('Members (1)');
    expect(await directory.values(group.dn, 'member')).not.toContain(
      leaving.dn
    );

    // Add members… finds people by name
    await members.getByRole('button', { name: 'Add members…' }).click();
    const dialog = new AddToGroupsDialog(page);
    await dialog.expectOpen(`Add members to ${group.cn}`);
    await expect(dialog.hint).toHaveText(
      'Type 3 characters of a name, an email address or an employee ID'
    );
    await dialog.search.fill(joining.displayName.split(' ')[1]);
    await dialog.options.filter({ hasText: joining.displayName }).click();
    await dialog.addButton.click();
    await app.expectToast(`${joining.uid} added to ${group.cn}`);
    await expect(members.getByRole('heading')).toHaveText('Members (2)');
    await expect(card.relatedLinks('Members')).toContainText([joining.uid]);
    expect(await directory.values(group.dn, 'member')).toContain(joining.dn);
    // and the new member's card lists the group
    await card.relatedLinks('Members').filter({ hasText: joining.uid }).click();
    await expect(app.entry().heading).toContainText(joining.displayName);
    await expect(
      app.entry().relatedLinks('Groups').filter({ hasText: group.cn })
    ).toBeVisible();
  });
});

test.describe('GROUP members table (#416)', () => {
  test('GROUP-14 members table and Export members', async ({
    page,
    directory,
  }) => {
    // Data of its own, in Human Resources: the seeded groups are shared.
    const member = await directory.createUser();
    const nested = await directory.createGroup({
      prefix: 'qa-nested',
      mail: `qa-nested-${uniquePart()}@lists.example.com`,
    });
    const group = await directory.createGroup({
      // A nested group is a member like an account: the directory stores DNs.
      members: [member, nested as unknown as typeof member],
    });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const card = app.entry();
    const members = card.related('Members');
    await expect(members.getByRole('heading')).toHaveText('Members (2)');

    const accountRow = members.getByRole('row').filter({ hasText: member.uid });
    await expect(accountRow.getByRole('cell').nth(0)).toHaveText(
      member.displayName
    );
    await expect(accountRow.getByRole('cell').nth(1)).toHaveText(member.uid);
    await expect(accountRow.getByRole('cell').nth(2)).toHaveText(member.mail);
    await expect(accountRow.getByRole('cell').nth(3)).toHaveText('Active');
    const groupRow = members.getByRole('row').filter({ hasText: nested.cn });
    await expect(groupRow.getByRole('cell').nth(0)).toHaveText(
      `${nested.cn} Group`
    );
    await expect(groupRow.locator('[data-member-kind]')).toHaveText('Group');
    // The × stays on each row
    await expect(
      accountRow.getByRole('button', {
        name: `Remove ${member.uid} from ${group.cn}`,
      })
    ).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      members.getByRole('button', { name: 'Export members' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`${group.cn}-members.csv`);
    const rows = (await readDownload(download))
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(rows[0]).toBe('Identifier,Full name,Email,Kind');
    expect(rows.slice(1).sort()).toEqual(
      [
        `${member.uid},${member.displayName},${member.mail},Account`,
        `${nested.cn},${nested.cn},${nested.mail ?? ''},Group`,
      ].sort()
    );
  });

  test('GROUP-15 members table pages like the lists', async ({
    page,
    directory,
  }) => {
    const { users } = await directory.createUsers(26);
    const group = await directory.createGroup({ members: users });
    const app = await new LoginPage(page).loginAs(ADMIN, `groups/${group.cn}`);
    const members = app.entry().related('Members');
    await expect(members.getByRole('heading')).toHaveText('Members (26)');
    await expect(members.locator('tbody tr')).toHaveCount(25);
    await expect(members.locator('.dc-count')).toContainText('26');
    await members.getByRole('button', { name: 'Next' }).click();
    await expect(members.locator('tbody tr')).toHaveCount(1);
    await expect(members.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});

test.describe('delegated group members', () => {
  // GROUP-11 adds a member to the seeded all-staff and removes it again:
  // in parallel, GROUP-13 could count it.
  test.describe.configure({ mode: 'default' });
  const salesOrg = { dn: ORG.sales, name: 'Sales', path: 'Sales' };

  test('GROUP-11 sophie manages the Sales members of all-staff', async ({
    page,
    directory,
  }) => {
    const app = await new LoginPage(page).loginAs(SOPHIE, 'groups/all-staff');
    test.skip(
      !(await serverDelegatesGroups(page)),
      'the server delegates no group membership (ldap-rest before 2.2.0)'
    );
    const joining = await directory.createUser({ org: salesOrg });
    const card = app.entry();
    await card.expectName('all-staff');
    const members = card.related('Members');
    await expect(members.getByRole('heading')).toHaveText('Members (3)');
    await expect(card.relatedLinks('Members')).toHaveText([
      'sophie.martin',
      'alice',
      'bob',
    ]);
    await expect(card.action('Edit')).toHaveCount(0);
    await expect(card.action('Delete')).toHaveCount(0);
    await expect(page.locator('[data-notice]')).toContainText(
      'You manage the members from your organizations; the other members are hidden'
    );

    await members.getByRole('button', { name: 'Add members…' }).click();
    const dialog = new AddToGroupsDialog(page);
    await dialog.expectOpen('Add members to all-staff');
    await dialog.search.fill(joining.displayName.split(' ')[1]);
    await dialog.options.filter({ hasText: joining.displayName }).click();
    await dialog.addButton.click();
    await app.expectToast(`${joining.uid} added to all-staff`);
    await expect(card.relatedLinks('Members')).toContainText([joining.uid]);

    await members
      .getByRole('button', { name: `Remove ${joining.uid} from all-staff` })
      .click();
    await app.expectToast(`${joining.uid} removed from all-staff`);
    await expect(card.relatedLinks('Members')).not.toContainText([joining.uid]);
  });

  test('GROUP-12 eric sees the Engineering members only', async ({ page }) => {
    const app = await new LoginPage(page).loginAs(ERIC, 'groups/all-staff');
    test.skip(
      !(await serverDelegatesGroups(page)),
      'the server delegates no group membership (ldap-rest before 2.2.0)'
    );
    const card = app.entry();
    await card.expectName('all-staff');
    await expect(card.relatedLinks('Members')).toHaveText([
      'eric.dubois',
      'carol',
      'dave',
    ]);
    await expect(card.action('Edit')).toHaveCount(0);
  });

  test('GROUP-13 admin reads every member and edits the delegation', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups/all-staff');
    const card = app.entry();
    await card.expectName('all-staff');
    await expect(card.relatedLinks('Members')).toHaveCount(8);
    await expect(card.action('Edit')).toBeVisible();
  });
  test('GROUP-16 sophie exports the members she sees of all-staff (#416)', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(SOPHIE, 'groups/all-staff');
    test.skip(
      !(await serverDelegatesGroups(page)),
      'the server delegates no group membership (ldap-rest before 2.2.0)'
    );
    const members = app.entry().related('Members');
    await expect(
      members.getByRole('row').filter({ hasText: 'alice' }).getByRole('cell')
    ).toContainText(['Alice Moreau', 'alice', 'alice@example.com', 'Active']);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      members.getByRole('button', { name: 'Export members' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('all-staff-members.csv');
    const csv = await readDownload(download);
    // Her own organizations' members, the table's rows and nobody else
    expect(csv).toContain('alice,Alice Moreau,alice@example.com,Account');
    expect(csv).toContain('bob,Bob Schneider,bob@example.com,Account');
    expect(csv).not.toContain('carol');
    expect(csv).not.toContain('dave');
  });
});
