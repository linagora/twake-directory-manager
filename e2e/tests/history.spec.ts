import type { Locator, Page } from '@playwright/test';

import { type ConsolePage, LoginPage, readDownload } from '../pages';
import { ResetPasswordDialog } from '../pages/dialogs';
import { ADMIN, ERIC } from '../support/accounts';
import { servesHistory } from '../support/api';
import { expect, test } from '../support/fixtures';

const BEFORE = '+33 6 00 00 00 00';
const AFTER = '+33 6 00 00 00 01';

/** The card's History section, opened, read again until it lists what is expected */
async function cardHistory(
  app: ConsolePage,
  expected: string
): Promise<Locator> {
  const fold = app.main.locator('[data-history]');
  // The server stores a record shortly after the write it audits: the card is read again until
  // the section lists it.
  await expect(async () => {
    await app.reload();
    await fold.locator('summary').click();
    await expect(fold.locator('[data-history-record]').first()).toContainText(
      expected,
      { timeout: 2_000 }
    );
  }).toPass({ timeout: 30_000 });
  return fold;
}

/** Changes Mobile on the card shown, as its form does */
async function editMobile(app: ConsolePage, value: string): Promise<void> {
  await app.entry().action('Edit').click();
  const form = app.form();
  await form.fill('Mobile', value);
  await form.submit();
  await app.expectToast('Saved');
}

/** The History page's records, as their lines read */
function records(page: Page): Locator {
  return page.locator('[data-main] [data-history-record]');
}

/**
 * History (#419): the records of ldap-rest's audit plugin, stored in the stack's PostgreSQL.
 * A local administrator's changes are made as the administrator of a branch of the test's own
 * (`tenant`), standing for sophie.martin: the seed stays as it is.
 */
test.describe('HISTORY changes recorded by the server (#419)', () => {
  test.beforeEach(async ({ loginInNewContext }) => {
    // The stack serves the History, as a deployment may: one that does not has no History.
    // Asked in a context of its own: signed in on the test's page, the administrator's session
    // would be the one each test's login finds, and every change would be theirs.
    const admin = await loginInNewContext(ADMIN);
    test.skip(!(await servesHistory(admin.page)), 'no History on this server');
  });

  test('HISTORY-01 an edit by a local administrator is on the card, old and new values, and on the History page', async ({
    page,
    directory,
    tenant,
  }) => {
    const user = await directory.createUser({
      org: tenant.org,
      extra: { mobile: BEFORE },
    });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `users/${user.uid}`
    );
    await editMobile(app, AFTER);

    const fold = await cardHistory(app, 'Changed');
    // First in its card: no separator above its title (#455)
    await expect(fold).toHaveCSS('border-top-style', 'none');
    const record = fold.locator('[data-history-record]').first();
    await expect(record.locator('.dc-history-changes li')).toContainText([
      `Mobile: ${BEFORE} → ${AFTER}`,
    ]);
    await expect(record.locator('.dc-history-meta')).toContainText(
      `${tenant.admin.uid} · ${tenant.org.path}`
    );

    await app.navItem('History').click();
    await expect(app.mainHeading).toHaveText('History');
    await page
      .getByRole('textbox', { name: 'Changed by', exact: true })
      .fill(tenant.admin.uid);
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    const listed = records(page).filter({ hasText: user.uid });
    await expect(listed.first()).toContainText(`Mobile: ${BEFORE} → ${AFTER}`);
    await expect(
      listed.first().getByRole('link', { name: user.uid })
    ).toHaveAttribute('href', `#/users/${encodeURIComponent(user.uid)}`);
  });

  test("HISTORY-02 a local administrator's History lists their branches' changes only", async ({
    page,
    directory,
    tenant,
    loginInNewContext,
  }) => {
    // Two changes made by the administrator of the whole directory: one in the tenant's branch,
    // one in a branch of its own. Not in Engineering: an entry added there, even for a moment,
    // would show in what the seeded eric.dubois reads, which other tests list exactly.
    const inside = await directory.createUser({
      org: tenant.org,
      extra: { mobile: BEFORE },
    });
    const elsewhere = await directory.createUser({
      org: await directory.createOrganization(),
      extra: { mobile: BEFORE },
    });
    const admin = await new LoginPage(page).loginAs(
      ADMIN,
      `users/${elsewhere.uid}`
    );
    await editMobile(admin, AFTER);
    await cardHistory(admin, 'Changed');
    await admin.open(`users/${inside.uid}`);
    await editMobile(admin, AFTER);
    await cardHistory(admin, 'Changed');

    // The tenant's administrator reads the change in their branch, and not the other one
    const boss = await loginInNewContext(tenant.admin, 'history');
    await expect(boss.mainHeading).toHaveText('History');
    const theirs = boss.main.locator('[data-history-record]');
    await expect(theirs.filter({ hasText: inside.uid }).first()).toContainText(
      `Mobile: ${BEFORE} → ${AFTER}`
    );
    await expect(theirs.filter({ hasText: elsewhere.uid })).toHaveCount(0);

    // eric.dubois reads neither: each record listed is in Engineering, or moved into or out of it
    const eric = await loginInNewContext(ERIC, 'history');
    await expect(eric.mainHeading).toHaveText('History');
    const listed = eric.main.locator('[data-history-record]');
    // Read: the records, or what stands for none, not the loading message
    await expect(
      eric.main.locator('[data-list] p.dc-empty', { hasText: /^Loading/ })
    ).toHaveCount(0);
    await expect(listed.filter({ hasText: inside.uid })).toHaveCount(0);
    await expect(listed.filter({ hasText: elsewhere.uid })).toHaveCount(0);
    for (const meta of await listed
      .locator('.dc-history-meta')
      .allTextContents())
      expect(meta).toMatch(/(· |→ )Engineering/);
  });

  test('HISTORY-03 a password reset is recorded with no value', async ({
    page,
    directory,
    tenant,
  }) => {
    const user = await directory.createUser({ org: tenant.org });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `users/${user.uid}`
    );
    const password = 'H1story-Passw0rd!';
    const dialog = new ResetPasswordDialog(page);
    await app.entry().action('Reset password').click();
    await dialog.expectOpen();
    await dialog.passwordInput.fill(password);
    await dialog.forceChange.uncheck();
    await dialog.confirmButton.click();
    await app.expectToast('Password changed');

    const fold = await cardHistory(app, 'Changed');
    const record = fold.locator('[data-history-record]').first();
    await expect(record.locator('.dc-history-changes li')).toContainText([
      'Password: changed (the value is not recorded)',
    ]);
    await expect(fold).not.toContainText(password);
  });

  test('HISTORY-04 the History page exports what its filters keep as a CSV file', async ({
    page,
    directory,
    tenant,
  }) => {
    const user = await directory.createUser({
      org: tenant.org,
      extra: { mobile: BEFORE },
    });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `users/${user.uid}`
    );
    await editMobile(app, AFTER);
    await cardHistory(app, 'Changed');

    await app.open('history');
    await page
      .getByRole('textbox', { name: 'Changed by', exact: true })
      .fill(tenant.admin.uid);
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    await expect(records(page).first()).toContainText(user.uid);
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export CSV', exact: true }).click(),
    ]);
    expect(file.suggestedFilename()).toMatch(
      /^history-\d{4}-\d{2}-\d{2}\.csv$/
    );
    const text = await readDownload(file);
    expect(text).toContain(
      'Time (UTC),Changed by,Change,Entry type,Entry,DN,Organization,Details'
    );
    expect(text).toContain(`${tenant.admin.uid},Changed,Account,${user.uid},`);
    expect(text).toContain(`Mobile: ${BEFORE} → ${AFTER}`);
    await app.expectToast(/changes? exported$/);
  });
});
