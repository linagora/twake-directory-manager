import type { Page } from '@playwright/test';

import { LoginPage, readDownload } from '../pages';
import type { ListPage } from '../pages';
import { ADMIN, CAROL, DAVE, ERIC, FRANK } from '../support/accounts';
import { expect, test } from '../support/fixtures';

const USER_COLUMNS = [
  'Identifier',
  'Employee ID',
  'Full name',
  'Email',
  'Department path',
  'Status',
];

/** A file as rows of cells: the seeded and the created values hold no comma or quote. */
function rows(text: string): string[][] {
  return text
    .replace(/^﻿/, '')
    .trim()
    .split(/\r?\n/)
    .map(line => line.split(','));
}

/** Chooses what "Export all" writes and returns the file saved. */
async function exportAll(
  page: Page,
  list: ListPage,
  choice: 'Columns shown' | 'All fields' | 'Colonnes affichées'
): Promise<{ name: string; text: string }> {
  await list.exportAllButton.click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    list.main.getByRole('menuitem', { name: choice }).click(),
  ]);
  return { name: file.suggestedFilename(), text: await readDownload(file) };
}

/**
 * Export all (N), on the whole result of a list (#415). The seeded Engineering is only read;
 * what the paging and the selection need is created in Human Resources.
 */
test.describe('EXPORT the whole result of a list', () => {
  test('EXPORT-01 Engineering exported whole: readable headings and values, no DN', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search('Engineering', 'Department path');
    await expect(list.ids()).toContainText([
      CAROL.uid,
      DAVE.uid,
      ERIC.uid,
      FRANK.uid,
    ]);
    const shown = await list.ids().allTextContents();
    await expect(list.exportAllButton).toHaveText(
      `Export all (${shown.length})`
    );

    const { name, text } = await exportAll(page, list, 'Columns shown');
    expect(name).toMatch(/^users-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(text.startsWith('﻿')).toBe(true);
    const table = rows(text);
    expect(table[0]).toEqual(USER_COLUMNS);
    const ids = table.slice(1).map(row => row[0]);
    expect([...ids].sort()).toEqual([...shown].sort());
    expect(ids).toEqual(
      expect.arrayContaining([CAROL.uid, DAVE.uid, ERIC.uid, FRANK.uid])
    );
    const frank = table.find(row => row[0] === FRANK.uid);
    expect(frank?.[5]).toBe('Disabled');
    expect(text).not.toMatch(/\b(cn|uid|ou|dc)=/);

    // The headings are those the list shows, in the language of the interface
    await app.setLanguage('fr');
    await list.search('');
    await list.searchIn.selectOption('twakeDepartmentPath');
    await list.search('Engineering');
    const heads = await list.columnHeaders.allTextContents();
    const french = await exportAll(page, list, 'Colonnes affichées');
    expect(rows(french.text)[0]).toEqual(heads);
    expect(rows(french.text)[0]).not.toEqual(USER_COLUMNS);
  });

  test('EXPORT-02 every page of a result, and the selection with the same headings and values', async ({
    page,
    directory,
  }) => {
    const { lastName } = await directory.createUsers(26);
    const disabled = await directory.createUser({
      lastName,
      status: 'disabled',
    });
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await list.setPerPage(25);
    await expect(list.rows).toHaveCount(25);
    await expect(list.exportAllButton).toHaveText('Export all (27)');

    const { text } = await exportAll(page, list, 'Columns shown');
    const table = rows(text);
    expect(table[0]).toEqual(USER_COLUMNS);
    expect(table).toHaveLength(28);
    expect(table.find(row => row[0] === disabled.uid)?.[5]).toBe('Disabled');

    // Export selection: the same headings, the same values
    await list.setPerPage(50);
    await list.rowCheckbox(disabled.uid).check();
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      list.exportButton.click(),
    ]);
    const selection = rows(await readDownload(file));
    expect(selection[0]).toEqual(USER_COLUMNS);
    expect(selection.slice(1)).toEqual([
      table.find(row => row[0] === disabled.uid),
    ]);
  });

  test('EXPORT-03 All fields adds the other readable fields, and Import Users matches the file without manual mapping', async ({
    page,
    directory,
  }) => {
    const account = await directory.createUser();
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(account.uid, 'Identifier');
    await expect(list.exportAllButton).toHaveText('Export all (1)');

    const { text } = await exportAll(page, list, 'All fields');
    const table = rows(text);
    expect(table[0]).toEqual(
      expect.arrayContaining([
        ...USER_COLUMNS.filter(heading => heading !== 'Department path'),
        'Department',
        'Phone',
        'Title',
        'Mailbox size',
      ])
    );
    expect(table[0]?.length).toBeGreaterThan(USER_COLUMNS.length);
    // Neither a technical name nor a password
    expect(table[0]).not.toContain('objectClass');
    // The organization is written once, under its own label
    expect(table[0]).not.toContain('Department path');
    expect(table[0]).not.toContain('userPassword');
    expect(table).toHaveLength(2);
    expect(text).not.toMatch(/\b(cn|uid|ou|dc)=/);

    await list.importButton.click();
    const panel = app.importPanel();
    await panel.expectOpen();
    await panel.feed(text, 'all-fields.csv');
    await expect(panel.readLine).toHaveText('1 row read from all-fields.csv');
    for (const [column, attribute] of [
      ['Employee ID', 'employeeNumber'],
      ['Full name', 'displayName'],
      ['Email', 'mail'],
      ['Department', 'twakeDepartmentLink'],
    ] as const)
      await expect(panel.mapping(column)).toHaveValue(attribute);
    for (const column of ['Phone', 'Title', 'Mailbox size'])
      await expect(panel.mapping(column)).not.toHaveValue('');
    await expect(panel.errors).toHaveCount(0);
    await expect(panel.checkButton).toBeEnabled();
  });
});
