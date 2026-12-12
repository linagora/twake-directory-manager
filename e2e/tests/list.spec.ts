import type { Locator } from '@playwright/test';

import {
  AddToGroupsDialog,
  ConfirmDialog,
  csv,
  LoginPage,
  readDownload,
} from '../pages';
import { ADMIN, ALICE, SEEDED_UIDS, SOPHIE } from '../support/accounts';
import { deletionOutcome } from '../support/api';
import { TEST_DOMAIN, TRANSIT, uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

const USER_COLUMNS = [
  'Identifier',
  'Employee ID',
  'Full name',
  'Email',
  'Department path',
  'Status',
];

test.describe('LIST lists, search and bulk actions', () => {
  test('LIST-01 users list: three-character search and List without searching', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();

    await list.search('al');
    await expect(list.searchGuard).toContainText(
      'Type at least 3 characters to search'
    );
    await expect(list.listEverythingButton).toHaveText(
      'List without searching'
    );
    await expect(list.table).toHaveCount(0);

    await list.search('ali');
    await expect(list.ids()).toHaveText(['alice']);

    await list.search('');
    await list.listEverything();
    await list.setPerPage(200);
    await expect(list.columnHeaders).toHaveText(USER_COLUMNS);
    const rows = await list.read();
    for (const uid of SEEDED_UIDS) {
      const row = rows.find(r => r.Identifier === uid);
      expect(row, uid).toBeDefined();
      expect(row?.Status, uid).toBe(uid === 'frank' ? 'Disabled' : 'Active');
    }
    // An exception shows as a badge, the norm as text (#172)
    await expect(list.cells('frank').locator('.dc-state-disabled')).toHaveText(
      'Disabled'
    );
    await expect(list.cells('alice').locator('.dc-state')).toHaveCount(0);
    await expect(list.cells('alice')).toHaveText([
      'alice',
      'E0010',
      'Alice Moreau',
      'alice@example.com',
      'Sales / France',
      'Active',
    ]);
    // 12 on a stack of its own; the other tests' accounts come and go
    await expect(list.counter).toHaveText(/^1–(\d+) of \1$/);
  });

  test('LIST-02 search scoped to one field', async ({ page }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();

    await expect(list.searchIn.locator('option')).toHaveText([
      'Every field',
      'Identifier',
      'Employee ID',
      'Common name',
      'Last name',
      'First name',
      'Email',
      // offered apart, kept out of Every field (#166)
      'Department path',
    ]);
    await list.search('Backend', 'Department path');
    await expect(list.ids()).toContainText(['carol', 'frank']);
    await list.search('Moreau', 'Last name');
    await expect(list.ids()).toHaveText(['alice']);
    await list.search('Moreau', 'Identifier');
    await expect(list.emptyState).toHaveText('No entry matches this search');
    await list.search('E002', 'Employee ID');
    await expect(list.ids()).toHaveText(['carol', 'dave', 'frank']);
    await list.search('example.com', 'Every field');
    await list.setPerPage(200);
    for (const uid of SEEDED_UIDS) await expect(list.row(uid)).toBeVisible();
    await list.search('Nguyen', 'Every field');
    await expect(list.ids()).toHaveText(['carol']);
  });

  test('LIST-03 groups list and search', async ({ page }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    const list = app.list();

    await expect(list.importButton).toHaveCount(0);
    await list.search('sales');
    await expect(list.ids()).toHaveText(['sales-team']);
    await expect(list.columnHeaders).toHaveText([
      'Name',
      'Email',
      'Department path',
      'List type',
    ]);
    await expect(list.cells('sales-team').nth(1)).toHaveText(
      'sales@example.com'
    );
    await expect(list.cells('sales-team').nth(2)).toHaveText('Sales');

    await list.search('');
    await list.listEverything();
    await list.setPerPage(200);
    for (const [cn, mail] of [
      ['all-staff', 'all-staff@lists.example.com'],
      ['sales-team', 'sales@example.com'],
      ['engineering', 'engineering@lists.example.com'],
      ['backend-guild', ''],
    ]) {
      await expect(list.cells(cn).nth(1), cn).toHaveText(mail);
    }

    await list.search('lists.example', 'Email');
    await expect(list.row('all-staff')).toBeVisible();
    await expect(list.row('engineering')).toBeVisible();
    await expect(list.row('sales-team')).toHaveCount(0);
    await expect(list.row('backend-guild')).toHaveCount(0);
  });

  test('LIST-04 paging and remembered page size', async ({
    page,
    directory,
  }) => {
    const { lastName } = await directory.createUsers(27);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();

    await list.search(lastName, 'Last name');
    await expect(list.perPage.locator('option')).toHaveText([
      '25',
      '50',
      '100',
      '200',
    ]);
    await list.setPerPage(25);
    await expect(list.counter).toHaveText('1–25 of 27');
    await expect(list.rows).toHaveCount(25);
    await expect(list.previousButton).toBeDisabled();
    await expect(list.nextButton).toBeEnabled();
    await list.nextButton.click();
    await expect(list.counter).toHaveText('26–27 of 27');
    await expect(list.rows).toHaveCount(2);
    await expect(list.nextButton).toBeDisabled();
    await list.previousButton.click();
    await expect(list.counter).toHaveText('1–25 of 27');

    await list.setPerPage(50);
    await expect(list.counter).toHaveText('1–27 of 27');
    await app.reload();
    await app.openList('Users');
    await list.search(lastName, 'Last name');
    await expect(list.perPage).toHaveValue('50');
    await expect(list.counter).toHaveText('1–27 of 27');
  });

  test('LIST-05 a deep department path is shortened, whole in its tooltip', async ({
    page,
    directory,
    tenant,
  }) => {
    const lyon = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Lyon',
    });
    const center = await directory.createOrganization({
      parent: lyon.dn,
      name: 'Center',
    });
    const user = await directory.createUser({ org: center });
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();

    await list.search(user.uid, 'Identifier');
    const path = list.cells(user.uid).nth(4);
    await expect(path).toHaveText(`${tenant.org.name} / … / ${center.name}`);
    await expect(path).toHaveAttribute('title', center.path);
  });

  test('LIST-06 export the selection as CSV', async ({ page, directory }) => {
    const { lastName, users } = await directory.createUsers(2, {
      extra: { description: 'exported' },
    });
    const formula = await directory.createUser({
      lastName,
      extra: {
        displayName: '=HYPERLINK("x")',
        employeeNumber: `-${uniquePart()}`,
      },
    });
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.listEverything();
    await list.setPerPage(200);

    await expect(list.bulkBar).toBeHidden();
    await list.rowCheckbox('alice').check();
    await expect(list.bulkBar).toBeVisible();
    await expect(list.exportButton).toHaveText('Export selection');
    await expect(list.deleteSelectionButton).toHaveText('Delete selection');
    await list.rowCheckbox('bob').check();
    await expect(list.bulkBar).toContainText('2 selected');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      list.exportButton.click(),
    ]);
    const csv = await readDownload(download);
    // A byte-order mark, for a spreadsheet to read it as UTF-8 (#77)
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).trim().split(/\r?\n/);
    expect(lines).toHaveLength(3);
    const headings = lines[0]?.split(',') ?? [];
    // The list's own headings, as Export all writes them (#415)
    expect(headings).toEqual(USER_COLUMNS);
    expect(lines.slice(1).join('\n')).toContain('alice@example.com');
    expect(lines.slice(1).join('\n')).toContain('bob@example.com');

    // A value a spreadsheet would run as a formula starts with an apostrophe
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(3);
    await list.selectAll.check();
    for (const user of [...users, formula])
      await expect(list.rowCheckbox(user.uid)).toBeChecked();
    const [exported] = await Promise.all([
      page.waitForEvent('download'),
      list.exportButton.click(),
    ]);
    const text = await readDownload(exported);
    expect(text).toContain(`'=HYPERLINK`);
    expect(text).toMatch(/'-[a-z]+/);
  });

  test('LIST-07 delete the selection', async ({
    page,
    directory,
    loginInNewContext,
  }) => {
    const { lastName, users } = await directory.createUsers(2);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(2);

    await list.selectAll.check();
    const confirm = new ConfirmDialog(page);
    await list.deleteSelectionButton.click();
    await confirm.expectOpen('Delete 2 entries?');
    await expect(confirm.items).toHaveCount(2);
    for (const user of users)
      await expect(confirm.items.filter({ hasText: user.uid })).toHaveCount(1);
    await expect(confirm.confirmButton).toHaveText('Delete 2 entries');
    await confirm.confirm();

    await expect(app.toast).toBeVisible();
    await expect(list.emptyState).toHaveText('No entry matches this search');
    for (const user of users)
      expect(await directory.exists(user.dn)).toBe(false);

    const alice = await loginInNewContext(ALICE, 'users');
    await expect(alice.nothingToManage).toBeVisible();
    await expect(alice.list().deleteSelectionButton).toHaveCount(0);
  });

  test('LIST-07 delete the selection: an entry the caller does not administer is left out', async ({
    page,
    directory,
    tenant,
  }) => {
    // entries in transit show in every administrator's list, but only admin
    // deletes them
    const lastName = `Mixed${uniquePart()}`;
    const own = await directory.createUser({ org: tenant.org, lastName });
    const inTransit = await directory.createUser({ org: TRANSIT, lastName });
    const app = await new LoginPage(page).loginAs(tenant.admin, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(2);

    await list.selectAll.check();
    const confirm = new ConfirmDialog(page);
    await list.deleteSelectionButton.click();
    // The question counts and names only what will go, and says what it
    // left out before asking (#266).
    await confirm.expectOpen('Delete 1 entry?');
    await expect(confirm.paragraphs).toContainText([
      await deletionOutcome(page),
      '1 entry you do not administer is left out.',
    ]);
    await expect(confirm.items).toHaveCount(1);
    await expect(confirm.items).toContainText(own.uid);
    await confirm.confirm();

    await expect(app.toast).toHaveText('Deleted');
    await expect(list.ids()).toHaveText([inTransit.uid]);
    expect(await directory.exists(inTransit.dn)).toBe(true);
    expect(await directory.exists(own.dn)).toBe(false);
  });

  test('LIST-08 reference data lists', async ({ page, loginInNewContext }) => {
    const app = await new LoginPage(page).loginAs(ADMIN);
    const list = app.list();
    const lists: [string, string][] = [
      ['positions', 'Positions'],
      ['titles', 'Titles'],
      ['accountStatuses', 'Account states'],
      ['listTypes', 'List types'],
      ['mailboxTypes', 'Group types'],
    ];
    for (const [hash, name] of lists) {
      await app.open(hash);
      await expect(list.heading).toHaveText(name);
      await expect(list.rows.first()).toBeVisible();
      await expect(list.searchGuard).toHaveCount(0);
      await expect(list.importButton).toHaveCount(0);
      await expect(
        list.main.getByRole('button', { name: /^New / })
      ).toHaveCount(0);
    }

    await app.open('listTypes');
    await expect(list.columnHeaders).toHaveText(['Name', 'Description']);
    await expect(list.ids()).toHaveText([
      'Members only',
      'Open to all',
      'Owners only',
    ]);
    await expect(list.main).not.toContainText('memberRestrictedList');
    await app.open('mailboxTypes');
    expect(
      (await list.ids().allTextContents()).map(id => id.trim()).sort()
    ).toEqual(['Distribution list', 'Group', 'Shared mailbox']);
    await app.open('accountStatuses');
    await expect(list.columnHeaders).toHaveText(['Name', 'Description']);
    await expect(list.rows).toHaveCount(4);

    // admin, a global administrator of the stack, adds and imports them (DOMAIN-01)
    await app.open('domains');
    await expect(list.heading).toHaveText('Mail domains');
    await expect(list.searchGuard).toHaveCount(0);
    await expect(list.newButton).toHaveText('New domain');
    await expect(list.columnHeaders).toHaveText(['Identifier', 'Mail domain']);
    await expect(list.row('example')).toBeVisible();
    expect(
      (await list.read()).filter(
        row => !TEST_DOMAIN.test(row['Mail domain'] ?? '')
      )
    ).toEqual([
      { Identifier: 'example', 'Mail domain': 'example.com' },
      { Identifier: 'lists', 'Mail domain': 'lists.example.com' },
    ]);

    const sophie = await loginInNewContext(SOPHIE, 'positions');
    await expect(sophie.list().row('Sales Manager')).toBeVisible();
  });

  test('LIST-09 the header checkbox reflects the selection and clears the page', async ({
    page,
    directory,
  }) => {
    const { lastName, users } = await directory.createUsers(3);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(3);
    const [first, ...others] = users;
    const indeterminate = (): Promise<boolean> =>
      list.selectAll.evaluate(box => (box as HTMLInputElement).indeterminate);

    await list.rowCheckbox(first?.uid ?? '').check();
    await expect.poll(indeterminate).toBe(true);
    await expect(list.selectAll).not.toBeChecked();

    for (const user of others) await list.rowCheckbox(user.uid).check();
    await expect(list.selectAll).toBeChecked();
    await expect.poll(indeterminate).toBe(false);

    await list.selectAll.click();
    for (const user of users)
      await expect(list.rowCheckbox(user.uid)).not.toBeChecked();
    await expect(list.selectAll).not.toBeChecked();
    await expect(list.bulkBar).toBeHidden();

    await list.selectAll.click();
    for (const user of users)
      await expect(list.rowCheckbox(user.uid)).toBeChecked();
    await expect(list.selectAll).toBeChecked();
    await expect(list.bulkBar).toContainText('3 selected');
  });

  test('LIST-10 back from a card returns to the list as it was left', async ({
    page,
    directory,
  }) => {
    const { lastName, users } = await directory.createUsers(27);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();

    await list.search('Moreau', 'Last name');
    await list.open('alice');
    await app.entry().expectName('Alice Moreau');
    await app.entry().backButton.click();
    await expect(list.searchBox).toHaveValue('Moreau');
    await expect(list.searchIn).toHaveValue('sn');
    await expect(list.ids()).toHaveText(['alice']);

    await list.open('alice');
    await app.entry().expectName('Alice Moreau');
    await page.goBack();
    await expect(list.searchBox).toHaveValue('Moreau');
    await expect(list.ids()).toHaveText(['alice']);

    await list.search(lastName, 'Last name');
    await list.setPerPage(25);
    await list.nextButton.click();
    await expect(list.counter).toHaveText('26–27 of 27');
    const onPageTwo = (await list.ids().first().textContent())?.trim() ?? '';
    expect(users.map(user => user.uid)).toContain(onPageTwo);
    await list.open(onPageTwo);
    await app.entry().expectIdentifier(onPageTwo);
    await app.entry().backButton.click();
    await expect(list.counter).toHaveText('26–27 of 27');
    await expect(list.searchBox).toHaveValue(lastName);

    await app.openList('Groups');
    await list.search('eng');
    await list.open('engineering');
    await app.entry().expectName('engineering');
    await app.entry().backButton.click();
    await expect(list.searchBox).toHaveValue('eng');
    await expect(list.row('engineering')).toBeVisible();
  });

  test('LIST-12 a keyboard user opens an entry from a list', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();

    /** Tabs from the search box to a row's link, past the controls and rows before it */
    const tabTo = async (row: Locator): Promise<void> => {
      const link = row.getByRole('link');
      await list.searchBox.focus();
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab');
        if (await link.evaluate(el => el === document.activeElement)) break;
      }
      await expect(link).toBeFocused();
    };

    await list.search('Moreau', 'Last name');
    await expect(list.row('alice').getByRole('link')).toHaveAttribute(
      'href',
      '#/users/alice'
    );
    await tabTo(list.row('alice'));
    await page.keyboard.press('Enter');
    await app.entry().expectName('Alice Moreau');
    await app.entry().backButton.click();
    await expect(list.searchBox).toHaveValue('Moreau');
    await expect(list.ids()).toHaveText(['alice']);

    await app.openList('Groups');
    await list.search('eng');
    await tabTo(list.row('engineering'));
    await page.keyboard.press('Enter');
    await app.entry().expectName('engineering');

    await app.open('accountStatuses');
    await expect(list.rows.first()).toBeVisible();
    await tabTo(list.rows.first());
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/accountStatuses\/[^/]+$/);
    await expect(app.entry().heading).toBeVisible();
  });

  test('LIST-11 a count of one reads in the singular', async ({
    page,
    directory,
    tenant,
  }) => {
    const one = await directory.createUsers(1);
    const two = await directory.createUsers(2);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    const panel = app.importPanel();

    const confirm = new ConfirmDialog(page);
    /**
     * Ticks every account of `lastName`, reads the bar, asks to delete them, reads the question
     * and the button, and says no
     */
    const askToDelete = async (
      lastName: string,
      selected: string,
      [question, button]: [string, string]
    ): Promise<void> => {
      await list.search(
        lastName,
        selected.includes('sélection') ? 'Nom de famille' : 'Last name'
      );
      await list.selectAll.check();
      await expect(list.bulkBar).toContainText(selected);
      await list.deleteSelectionButton.click();
      await expect(confirm.title).toHaveText(question);
      await expect(confirm.confirmButton).toHaveText(button);
      await confirm.cancel();
    };
    /** Opens Import CSV and feeds it `count` valid rows into the tenant's organization */
    const feed = async (count: number): Promise<void> => {
      const rows = [
        [
          'Employee ID',
          'Last name',
          'First name',
          'Full name',
          'Email',
          'Department',
        ],
      ];
      for (let i = 0; i < count; i++) {
        const unique = uniquePart();
        directory.trackUser(`one.${unique}`);
        rows.push([
          `I-${unique}`,
          'One',
          'Row',
          'Row One',
          `one.${unique}@example.com`,
          tenant.org.path,
        ]);
      }
      await list.importButton.click();
      await panel.feed(csv(rows));
    };

    await askToDelete(one.lastName, '1 selected', [
      'Delete 1 entry?',
      'Delete 1 entry',
    ]);
    await askToDelete(two.lastName, '2 selected', [
      'Delete 2 entries?',
      'Delete 2 entries',
    ]);
    await feed(1);
    await expect(panel.readLine).toHaveText('1 row read from x.csv');
    await panel.check();
    await expect(panel.runButton).toHaveText('Import 1 entry');
    await panel.run();
    await expect(panel.stat('created')).toHaveText('1');
    await panel.closeButton.click();
    // the list shows what the import created, until asked back to its search
    await list.backToSearchButton.click();

    await app.setLanguage('fr');
    await askToDelete(one.lastName, '1 sélectionné', [
      'Supprimer 1 entrée ?',
      'Supprimer 1 entrée',
    ]);
    await askToDelete(two.lastName, '2 sélectionnés', [
      'Supprimer 2 entrées ?',
      'Supprimer 2 entrées',
    ]);
    await feed(1);
    await expect(panel.readLine).toHaveText('1 ligne lue dans x.csv');
    await panel.check();
    await expect(panel.stats.first()).toHaveText(
      /^\s*1\s+prête à importer\s*$/
    );
    await expect(panel.runButton).toHaveText('Importer 1 entrée');
    await panel.run();
    await expect(panel.stats.first()).toHaveText(/^\s*1\s+créée\s*$/);
    await panel.closeButton.click();
    await feed(2);
    await expect(panel.readLine).toHaveText('2 lignes lues dans x.csv');
    await panel.check();
    await expect(panel.stats.first()).toHaveText(
      /^\s*2\s+prêtes à importer\s*$/
    );
    await expect(panel.runButton).toHaveText('Importer 2 entrées');
  });

  test('LIST-13 the LINAGORA badge covers no row', async ({ page }) => {
    // Fixed in the corner, it hid the Status cell of the row under it and
    // took its clicks.
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    const badge = page.locator('a.dc-powered');
    // A short page still ends with it, at the bottom of the window.
    await expect(list.listEverythingButton).toBeVisible();
    await expect(badge).toBeVisible();
    const bottom = await badge.evaluate(
      element => window.innerHeight - element.getBoundingClientRect().bottom
    );
    expect(bottom).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(24);

    // A short window puts rows where it was.
    await page.setViewportSize({ width: 1280, height: 480 });
    await list.listEverything();
    await expect(list.rows.first()).toBeVisible();
    /** The rows the badge overlaps, all measured in one frame */
    const covered = (): Promise<string[]> =>
      badge.evaluate(element => {
        const logo = element.getBoundingClientRect();
        return Array.from(document.querySelectorAll('tbody tr'))
          .filter(row => {
            const box = row.getBoundingClientRect();
            return (
              box.left < logo.right &&
              logo.left < box.right &&
              box.top < logo.bottom &&
              logo.top < box.bottom
            );
          })
          .map(row => row.textContent ?? '');
      });
    expect(await covered()).toEqual([]);
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight })
    );
    await expect(badge).toBeInViewport({ ratio: 1 });
    expect(await covered()).toEqual([]);
  });

  test('LIST-14 the selection joins a group, and changes state, in one action', async ({
    page,
    directory,
    tenant,
  }) => {
    // One visit to each card, forty after an import of forty (#170)
    const { lastName, users } = await directory.createUsers(2, {
      org: tenant.org,
    });
    const group = await directory.createGroup({ org: tenant.org });
    const app = await new LoginPage(page).loginAs(tenant.admin, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(2);
    await list.selectAll.check();
    await expect(list.bulkBar.getByRole('button')).toHaveText([
      'Export selection',
      'Add to a group…',
      'Change state…',
      'Reset passwords…',
      'Move to…',
      'Delete selection',
    ]);

    await list.bulkBar.getByRole('button', { name: 'Add to a group…' }).click();
    const groups = new AddToGroupsDialog(page);
    await groups.expectOpen('Add 2 accounts to groups');
    await groups.choose(group.cn);
    await groups.addButton.click();
    await app.expectToast(`2 accounts added to ${group.cn}`);
    for (const user of users)
      expect(await directory.values(group.dn, 'member')).toContain(user.dn);
    await expect(list.bulkBar).toBeHidden();

    await list.selectAll.check();
    await list.bulkBar.getByRole('button', { name: 'Change state…' }).click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('heading', { level: 2 })).toHaveText(
      'Change state — 2 accounts'
    );
    await panel.getByRole('radio', { name: 'Disabled', exact: true }).check();
    await panel.locator('button[type=submit]').click();
    await app.expectToast('2 accounts are now Disabled');
    await expect(panel).toBeHidden();
    await expect(list.bulkBar).toBeHidden();
    for (const user of users)
      await expect(list.cells(user.uid).nth(5)).toHaveText('Disabled');
  });

  test('LIST-15 the search, its scope, the table and each row’s box are named', async ({
    page,
  }) => {
    // A placeholder goes as one types, and ten boxes all read "Select this
    // row": a screen reader could not tell which account it ticked (#211).
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await expect(list.searchBox).toHaveAccessibleName('Search Users');
    await expect(list.searchIn).toHaveAccessibleName('Search in');
    await list.listEverything();
    await expect(list.table).toHaveAccessibleName('Users');
    // What the load brought, then each change of selection, is said to a
    // screen reader (#212)
    const said = page.locator('[data-announce]');
    await expect(said).toHaveText(/^1–\d+ of \d+$/);
    await list.rowCheckbox('alice').check();
    await expect(said).toHaveText('1 selected');
    await list.rowCheckbox('bob').check();
    await expect(said).toHaveText('2 selected');
    await list.rowCheckbox('alice').uncheck();
    await expect(said).toHaveText('1 selected');
    await list.rowCheckbox('bob').uncheck();
    await expect(said).toHaveText('Selection cleared');
    // A term no entry of the parallel suite can hold: `zzz` matched one of
    // another test's random names in a run.
    await list.search(uniquePart(20));
    await expect(said).toHaveText('No entry matches this search');
    // Emptied, the search lists everything again, and says so
    await list.search('');
    await expect(said).toHaveText(/^1–\d+ of \d+$/);
    await expect(list.columnHeaders.first()).toHaveAttribute('scope', 'col');
    await expect(list.selectAll).toHaveAccessibleName(
      'Select all rows on this page'
    );
    await expect(list.rowCheckbox('alice')).toHaveAccessibleName(
      'Select alice'
    );
    await expect(list.rowCheckbox('bob')).toHaveAccessibleName('Select bob');

    await app.setLanguage('fr');
    await expect(list.searchBox).toHaveAccessibleName(
      'Rechercher dans Utilisateurs'
    );
    await expect(list.searchIn).toHaveAccessibleName('Rechercher dans');
    await app.setLanguage('en');

    await app.open('groups');
    await expect(list.searchBox).toHaveAccessibleName('Search Groups');
    await list.listEverything();
    await expect(list.rowCheckbox('sales-team')).toHaveAccessibleName(
      'Select sales-team'
    );
  });

  test('LIST-16 the keyboard keeps its place when the list is redrawn', async ({
    page,
  }) => {
    // Ticking a row, listing everything or turning a page dropped the focus
    // on the page, and the next Tab started again at the search box (#208).
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.listEverythingButton.focus();
    await page.keyboard.press('Enter');
    await expect(list.rows.first()).toBeVisible();
    await expect(list.rows.first().getByRole('link')).toBeFocused();

    const bob = list.rowCheckbox('bob');
    await bob.focus();
    await page.keyboard.press('Space');
    await expect(bob).toBeChecked();
    await expect(bob).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(list.row('bob').getByRole('link')).toBeFocused();

    await list.selectAll.focus();
    await page.keyboard.press('Space');
    await expect(list.selectAll).toBeFocused();
    await expect(list.selectAll).toBeChecked();
    await page.keyboard.press('Space');
    await expect(list.selectAll).toBeFocused();

    await list.perPage.focus();
    await list.perPage.selectOption('50');
    await expect(list.perPage).toHaveValue('50');
    await expect(list.perPage).toBeFocused();
    if (await list.nextButton.isEnabled()) {
      await list.nextButton.focus();
      await page.keyboard.press('Enter');
      await expect(list.nextButton.or(list.previousButton)).toBeFocused();
    }
  });

  // #409: sorted and filtered in the browser, over the rows read. Only the
  // seeded accounts and groups are checked: the other tests' come and go.

  test('LIST-25 a column heading sorts the list, ascending then descending, kept from a card', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.listEverything();
    await list.setPerPage(200);
    await expect(list.columnHeader('Identifier')).toHaveAttribute(
      'aria-sort',
      'ascending'
    );

    /** The full names of the seeded accounts, in the order shown */
    const seededNames = async (): Promise<string[]> =>
      (await list.read())
        .filter(row => SEEDED_UIDS.includes(row.Identifier ?? ''))
        .map(row => row['Full name'] ?? '');
    const byName = (a: string, b: string): number =>
      a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

    await list.sortBy('Full name');
    await expect(list.columnHeader('Full name')).toHaveAttribute(
      'aria-sort',
      'ascending'
    );
    await expect(list.columnHeader('Identifier')).not.toHaveAttribute(
      'aria-sort',
      /.+/
    );
    const ascending = await seededNames();
    expect(ascending).toEqual([...ascending].sort(byName));
    expect(ascending.length).toBe(SEEDED_UIDS.length);

    // From the keyboard, a second time: descending.
    await list.columnHeader('Full name').getByRole('button').focus();
    await page.keyboard.press('Enter');
    await expect(list.columnHeader('Full name')).toHaveAttribute(
      'aria-sort',
      'descending'
    );
    await expect(
      list.columnHeader('Full name').getByRole('button')
    ).toBeFocused();
    expect(await seededNames()).toEqual([...ascending].reverse());

    // Kept from a card and a new search.
    await list.open('alice');
    await app.entry().expectName('Alice Moreau');
    await app.entry().backButton.click();
    await expect(list.columnHeader('Full name')).toHaveAttribute(
      'aria-sort',
      'descending'
    );
    await list.search('Engineering', 'Department path');
    await expect(list.columnHeader('Full name')).toHaveAttribute(
      'aria-sort',
      'descending'
    );
  });

  test('LIST-26 the state filter lists the disabled accounts without a search', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await expect(list.searchGuard).toBeVisible();
    await expect(list.filter('Status').locator('option')).toContainText([
      'All',
      'Active',
      'Disabled',
    ]);

    // Chosen with nothing typed, it reads as List without searching does.
    await list.filter('Status').selectOption({ label: 'Disabled' });
    await expect(list.table).toBeVisible();
    await list.setPerPage(200);
    const seeded = async (): Promise<string[]> =>
      (await list.read())
        .map(row => row.Identifier ?? '')
        .filter(uid => SEEDED_UIDS.includes(uid));
    expect(await seeded()).toEqual(['frank']);
    for (const row of await list.read()) expect(row.Status).toBe('Disabled');
    await expect(list.counter).toHaveText(
      /^1–(\d+) of \1 \(filtered from \d+\)$/
    );

    await list.filter('Status').selectOption({ label: 'Active' });
    await expect(list.row('frank')).toHaveCount(0);
    await expect(list.row('alice')).toBeVisible();

    // Kept from a card; Clear filters lists them all again.
    await list.open('alice');
    await app.entry().expectName('Alice Moreau');
    await app.entry().backButton.click();
    await expect(list.filter('Status')).toHaveValue(/cn=active,/);
    await expect(list.row('frank')).toHaveCount(0);
    await list.clearFiltersButton.click();
    await expect(list.row('frank')).toBeVisible();
    await expect(list.counter).not.toContainText('filtered from');
  });

  test('LIST-27 the organization filter, with or without its sub-organizations', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.listEverything();
    await list.setPerPage(200);
    await expect(list.subOrganizations).toBeChecked();
    await expect(
      list.main.locator('#dc-list-organizations option[value="Engineering"]')
    ).toHaveCount(1);
    const seeded = async (): Promise<string[]> =>
      (await list.read())
        .map(row => row.Identifier ?? '')
        .filter(uid => SEEDED_UIDS.includes(uid))
        .sort();

    await list.filterByOrganization('Engineering');
    await expect(list.row('alice')).toHaveCount(0);
    expect(await seeded()).toEqual(['carol', 'dave', 'eric.dubois', 'frank']);

    await list.subOrganizations.uncheck();
    await expect(list.row('carol')).toHaveCount(0);
    expect(await seeded()).toEqual(['eric.dubois']);
  });

  test('LIST-28 the group type filter lists the shared mailboxes', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    const list = app.list();
    await list.listEverything();
    await list.setPerPage(200);
    await expect(list.filter('List type')).toBeVisible();
    await list.filter('Group type').selectOption({ label: 'Shared mailbox' });
    await expect(list.row('sales-team')).toBeVisible();
    for (const cn of ['all-staff', 'engineering', 'backend-guild'])
      await expect(list.row(cn), cn).toHaveCount(0);
  });
});
