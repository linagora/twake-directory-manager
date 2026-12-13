import type { Page } from '@playwright/test';

import { LoginPage, readDownload } from '../pages';
import { ADMIN, ERIC, SOPHIE } from '../support/accounts';
import { expect, test } from '../support/fixtures';

/** A row of the Administrators page: an account's role on an organization. */
const row = (page: Page, account: { dn: string }, organization: string) =>
  page.locator(`[data-administrator="${account.dn}"]`).filter({
    has: page.locator('td:nth-child(3)', {
      hasText: new RegExp(`^${organization}$`),
    }),
  });

/**
 * Who administers what (#413, #422), as the server reads it for each caller
 * (linagora/ldap-rest#920). The seed names admin on the top, Sophie on Sales, Eric on
 * Engineering, Henry the helpdesk and Iris a reader of Human Resources, and all-staff delegates
 * its members to Sales and Engineering: the tests only read them, and create what they change.
 */
test.describe('ADMINS who administers what', () => {
  test('ADMINS-01 the global administrator sees every role holder, the delegated groups, and exports them', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN);
    await app.navItem('Administrators').click();
    await expect(app.mainHeading).toHaveText('Administrators');

    await expect(row(page, SOPHIE, 'Sales').locator('td').nth(1)).toHaveText(
      'Administrator'
    );
    await expect(
      row(page, ERIC, 'Engineering').locator('td').nth(1)
    ).toHaveText('Administrator');
    await expect(
      page
        .locator('[data-administrator="uid=henry,ou=users,dc=example,dc=com"]')
        .locator('td')
        .nth(1)
    ).toHaveText('Helpdesk');
    await expect(
      page
        .locator('[data-administrator="uid=iris,ou=users,dc=example,dc=com"]')
        .locator('td')
        .nth(1)
    ).toHaveText('Reader');
    await expect(
      page.locator(
        '[data-delegated-group="cn=all-staff,ou=groups,dc=example,dc=com"] td'
      )
    ).toHaveText(['all-staff', /Sales.*Engineering|Engineering.*Sales/]);

    // The filter narrows the rows, and the export writes those shown
    await app.main
      .getByRole('searchbox', { name: 'Filter administrators' })
      .fill('Sophie');
    await expect(page.locator('[data-administrator]')).toHaveCount(1);
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      app.main.getByRole('button', { name: 'Export (1)' }).click(),
    ]);
    expect(file.suggestedFilename()).toMatch(
      /^Administrators-\d{4}-\d{2}-\d{2}\.csv$/
    );
    const lines = (await readDownload(file))
      .replace(/^﻿/, '')
      .trim()
      .split(/\r?\n/);
    expect(lines).toEqual([
      'Name,Identifier,Email,Role,Organization,State',
      'Sophie Martin,sophie.martin,sophie.martin@example.com,Administrator,Sales,Active',
    ]);
  });

  test('ADMINS-02 a local administrator sees the role holders of their branch only', async ({
    loginInNewContext,
  }) => {
    for (const [account, own, other] of [
      [SOPHIE, 'Sales', ERIC],
      [ERIC, 'Engineering', SOPHIE],
    ] as const) {
      const app = await loginInNewContext(account, 'administrators');
      await expect(app.mainHeading).toHaveText('Administrators');
      await expect(row(app.page, account, own)).toHaveCount(1);
      await expect(
        app.page.locator(`[data-administrator="${other.dn}"]`)
      ).toHaveCount(0);
      await expect(
        app.page.locator(`[data-administrator="${ADMIN.dn}"]`)
      ).toHaveCount(0);
    }
  });

  test('ADMINS-03 a holder whose account is disabled stands out', async ({
    page,
    directory,
  }) => {
    const holder = await directory.createUser({ status: 'disabled' });
    const organization = await directory.createOrganization({
      localAdmins: [holder],
    });
    const app = await new LoginPage(page).loginAs(ADMIN, 'administrators');
    const shown = row(page, holder, organization.path);
    await expect(shown.locator('td').first()).toContainText(
      `${holder.displayName} Account not active`
    );
    await expect(shown.locator('td').nth(3)).toHaveText('Disabled');
    await expect(app.mainHeading).toHaveText('Administrators');
  });

  test('ADMINS-04 the card says who administers an account, nearest organization first', async ({
    page,
    loginInNewContext,
  }) => {
    // The global administrator reads the whole chain
    const app = await new LoginPage(page).loginAs(ADMIN, 'users/alice');
    const card = app.entry();
    await expect(card.administration).not.toHaveAttribute('open', '');
    let said = await card.showAdministration();
    await expect(said.locator('[data-who-organization]')).toHaveText([
      /^\s*Sales\s+Sophie Martin\s+— Administrator\s*$/,
      /^\s*organization\s+Ada Admin\s+— Administrator\s*$/,
    ]);
    await expect(said.locator('[data-who-enclosing]')).toHaveCount(0);
    await expect(said.locator('[data-who-own] li')).toHaveText([
      'You can change it.',
      'You can delete it.',
    ]);

    // Sophie reads up to Sales: what lies above is said, not named
    const sophie = await loginInNewContext(SOPHIE, 'users/alice');
    said = await sophie.entry().showAdministration();
    await expect(said.locator('[data-who-organization]')).toHaveText([
      /^\s*Sales\s+Sophie Martin\s+— Administrator\s*$/,
    ]);
    await expect(said.locator('[data-who-enclosing]')).toBeVisible();
    await expect(said).not.toContainText('Ada Admin');
  });

  test('ADMINS-05 a delegating group says who manages its members from each organization', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ERIC, 'groups/all-staff');
    const said = await app.entry().showAdministration();
    const delegated = said.locator('[data-who-delegated]');
    await expect(
      delegated.filter({ hasText: /^\s*Engineering:/ })
    ).toContainText('Eric Dubois');
    // Sales is not Eric's to read: the server answers it as naming no one
    await expect(delegated.filter({ hasText: /^\s*Sales:/ })).toContainText(
      'no administrator you can see'
    );
    // admin, named on the top only, gets nothing through the delegation
    await expect(said.locator('.dc-who-delegated')).not.toContainText(
      'Ada Admin'
    );
    await expect(said.locator('[data-who-own] li')).toHaveText([
      'You can add and remove its members from your own organizations.',
    ]);
  });
});
