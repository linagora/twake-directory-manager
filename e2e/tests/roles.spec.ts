import { readFileSync } from 'node:fs';

import { type Download } from '@playwright/test';

import { LoginPage, ResetPasswordDialog } from '../pages';
import { ADMIN, ERIN, HENRY, IRIS, ORG } from '../support/accounts';
import { callApi, roleOn } from '../support/api';
import { HUMAN_RESOURCES } from '../support/directory';
import { expect, test } from '../support/fixtures';

const STATUS = 'ou=twakeAccountStatus,ou=nomenclature,dc=example,dc=com';

async function readDownload(download: Download): Promise<string> {
  return readFileSync(await download.path(), 'utf8');
}

/**
 * The helpdesk and the readers of an organization (#424): the seed names henry the helpdesk of
 * Human Resources and iris a reader there. The accounts they act on are the test's own, which
 * land in Human Resources; the seed's are only read.
 */
test.describe('ROLE helpdesk and readers of an organization (#424)', () => {
  test.describe('as the helpdesk and the reader', () => {
    test.beforeEach(async ({ page }) => {
      // The roles from ldap-rest 2.10.0; on the floor of the range, henry holds nothing
      await new LoginPage(page).loginAs(HENRY);
      test.skip(
        (await roleOn(page, ORG.humanResources)) !== 'helpdesk',
        'no helpdesk role on this server'
      );
    });

    test('ROLE-01 the helpdesk sets a password and switches an account between Active and Disabled, nothing else', async ({
      page,
      directory,
      loginInNewContext,
    }) => {
      const user = await directory.createUser({ status: 'noaccess' });
      const app = await new LoginPage(page).loginAs(HENRY, `users/${user.uid}`);

      // Under its own title: a helpdesk administers nothing
      await expect(app.banner).toContainText('You are the helpdesk of');
      await expect(app.banner).not.toContainText('You administer');
      await expect(app.scopeBranches).toHaveText([
        /^\s*Human Resources\s+passwords, unlocking and Active or Disabled\s*$/,
      ]);

      const card = app.entry();
      await card.expectName(user.displayName);
      await expect(card.actions()).toHaveText([
        'Reset password',
        'Change state…',
      ]);
      await expect(card.action('Edit')).toHaveCount(0);
      await expect(card.action('Delete')).toHaveCount(0);
      await expect(card.action('Hand over')).toHaveCount(0);

      // No access is none of the helpdesk's: Active and Disabled only
      await card.changeState.click();
      await expect(card.statePanel).toContainText('Current state: No access');
      await expect(card.stateChoices()).toHaveCount(2);
      await expect(card.stateChoice('Active')).toBeVisible();
      await expect(card.stateChoice('Disabled')).toBeVisible();
      await card.statePanel.getByRole('button', { name: 'Cancel' }).click();
      await expect(card.statePanel).toBeHidden();

      await card.changeStateTo('Active');
      await app.expectToast(`${user.displayName} is now Active`);
      await expect(card.detail('Status')).toHaveText('Active');
      await card.changeState.click();
      await expect(card.stateChoices()).toHaveCount(1);
      await expect(card.stateChoice('Disabled')).toBeVisible();
      await card.statePanel.getByRole('button', { name: 'Cancel' }).click();
      await card.changeStateTo('Disabled');
      await app.expectToast(`${user.displayName} is now Disabled`);
      expect(await directory.values(user.dn, 'twakeAccountStatus')).toEqual([
        `cn=disabled,${STATUS}`,
      ]);
      await card.changeStateTo('Active');
      await app.expectToast(`${user.displayName} is now Active`);

      const dialog = new ResetPasswordDialog(page);
      await card.action('Reset password').click();
      await dialog.expectOpen();
      await dialog.passwordInput.fill('H3lpd3sk-Passw0rd!');
      await dialog.forceChange.uncheck();
      await dialog.confirmButton.click();
      await app.expectToast('Password changed');
      const signedIn = await loginInNewContext({
        ...user,
        password: 'H3lpd3sk-Passw0rd!',
      });
      await expect(signedIn.banner).toBeVisible();
    });

    test('ROLE-02 the server refuses the helpdesk every other write', async ({
      page,
      directory,
    }) => {
      const user = await directory.createUser();
      const writes: [string, string, unknown?][] = [
        [
          'PUT',
          `/api/v1/ldap/users/${user.uid}`,
          { replace: { mobile: '+00 0' } },
        ],
        [
          'POST',
          `/api/v1/ldap/users/${user.uid}/status`,
          { state: 'noAccess' },
        ],
        ['DELETE', `/api/v1/ldap/users/${user.uid}`],
        [
          'PUT',
          `/api/v1/ldap/organizations/${encodeURIComponent(ORG.humanResources)}`,
          { replace: { description: 'Taken over' } },
        ],
      ];
      for (const [method, path, body] of writes) {
        const answer = await callApi(page, method, path, body);
        expect(answer.status, `${method} ${path}`).toBe(403);
      }
      expect(await directory.exists(user.dn)).toBe(true);
      expect(await directory.values(user.dn, 'mobile')).toEqual([]);
      expect(await directory.values(user.dn, 'twakeAccountStatus')).toEqual([
        `cn=active,${STATUS}`,
      ]);
      expect(await directory.values(ORG.humanResources, 'description')).toEqual(
        []
      );
    });

    test('ROLE-03 the helpdesk changes nothing of the organization, nor their own account', async ({
      page,
    }) => {
      const app = await new LoginPage(page).loginAs(HENRY);
      const organizations = await app.openOrganizations(ORG.humanResources);
      const card = organizations.card;
      await expect(card.heading).toHaveText(HUMAN_RESOURCES.name);
      await expect(card.detail('Helpdesk')).toHaveText(HENRY.uid);
      await expect(card.detail('Readers')).toHaveText(IRIS.uid);
      await expect(card.actions()).toHaveCount(0);
      await expect(organizations.addButton(HUMAN_RESOURCES.name)).toHaveCount(
        0
      );

      const list = await app.openList('Users');
      await expect(list.newButton).toHaveCount(0);
      await expect(list.importButton).toHaveCount(0);

      // His own account holds a role: the server refuses him any write on it
      await app.open(`users/${HENRY.uid}`);
      await app.entry().expectName(HENRY.displayName);
      await expect(app.entry().actions()).toHaveCount(0);
    });

    test('ROLE-04 a reader reads and exports, and changes nothing', async ({
      loginInNewContext,
    }) => {
      const app = await loginInNewContext(IRIS);
      const page = app.page;
      await expect(app.banner).toContainText('Read only');
      await expect(app.banner).not.toContainText('You administer');
      await expect(app.scopeBranches).toHaveText([/^\s*Human Resources\s*$/]);

      const list = await app.openList('Users');
      await expect(list.newButton).toHaveCount(0);
      await expect(list.importButton).toHaveCount(0);
      await list.search(ERIN.uid, 'Identifier');
      await expect(list.ids()).toHaveText([ERIN.uid]);
      await list.rowCheckbox(ERIN.uid).check();
      await expect(list.exportButton).toHaveText('Export selection');
      await expect(list.deleteSelectionButton).toHaveCount(0);
      await expect(list.bulkBar.getByRole('button')).toHaveText([
        'Export selection',
      ]);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        list.exportButton.click(),
      ]);
      expect(await readDownload(download)).toContain(ERIN.mail);

      await list.open(ERIN.uid);
      const card = app.entry();
      await card.expectName(ERIN.displayName);
      await expect(card.actions()).toHaveCount(0);
      for (const action of [
        'Edit',
        'Reset password',
        'Change state…',
        'Delete',
      ])
        await expect(card.action(action)).toHaveCount(0);

      const organizations = await app.openOrganizations(ORG.humanResources);
      await expect(organizations.card.heading).toHaveText(HUMAN_RESOURCES.name);
      await expect(organizations.card.actions()).toHaveCount(0);
    });
  });

  test('ROLE-05 an administrator names the helpdesk and the readers of an organization', async ({
    page,
    directory,
  }) => {
    const org = await directory.createOrganization();
    const helpdesk = await directory.createUser({ org });
    const reader = await directory.createUser({ org });
    const app = await new LoginPage(page).loginAs(ADMIN);
    const organizations = await app.openOrganizations(org.dn);
    const card = organizations.card;
    await expect(card.heading).toHaveText(org.name);
    await expect(card.emptyField('Helpdesk')).toHaveCount(1);
    await expect(card.emptyField('Readers')).toHaveCount(1);

    await card.action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${org.name}`);
    await form.pick('Helpdesk', helpdesk.uid, helpdesk.uid);
    await form.pick('Readers', reader.uid, reader.uid);
    await form.submit();
    await app.expectToast('Saved');
    await expect(card.detail('Helpdesk')).toHaveText(helpdesk.uid);
    await expect(card.detail('Readers')).toHaveText(reader.uid);
    expect(await directory.values(org.dn, 'twakeHelpdeskLink')).toEqual([
      helpdesk.dn,
    ]);
    expect(await directory.values(org.dn, 'twakeReaderLink')).toEqual([
      reader.dn,
    ]);

    await card.action('Edit').click();
    await form.expectOpen(`Edit — ${org.name}`);
    await form.removeToken('Helpdesk', helpdesk.uid);
    await form.removeToken('Readers', reader.uid);
    await form.submit();
    await app.expectToast('Saved');
    expect(await directory.values(org.dn, 'twakeHelpdeskLink')).toEqual([]);
    expect(await directory.values(org.dn, 'twakeReaderLink')).toEqual([]);
  });

  test('ROLE-06 a helpdesk named reader of a sub-organization is its helpdesk there', async ({
    page,
    directory,
  }) => {
    // An organization of the test's own, its helpdesk named reader of a sub-organization:
    // the server lets the helpdesk act on the sub-organization's accounts
    const org = await directory.createOrganization();
    const child = await directory.createOrganization({ parent: org.dn });
    const helpdesk = await directory.createUser({ org, prefix: 'desk' });
    await directory.addValues(org.dn, 'twakeHelpdeskLink', [helpdesk.dn]);
    await directory.addValues(child.dn, 'twakeReaderLink', [helpdesk.dn]);
    const user = await directory.createUser({ org: child });
    const app = await new LoginPage(page).loginAs(
      helpdesk,
      `users/${user.uid}`
    );
    // The server reports the enclosing role on the sub-organization (linagora/ldap-rest#905),
    // and the banner lists it under the helpdesk's title, not under Read only
    expect(await roleOn(page, child.dn)).toBe('helpdesk');
    await expect(app.banner).toContainText('You are the helpdesk of');
    await expect(app.banner).not.toContainText('Read only');
    await expect(app.scopeBranches).toHaveCount(2);
    await expect(
      app.scopeBranches.filter({ hasText: child.name })
    ).toContainText('passwords, unlocking and Active or Disabled');

    // The card offers what the server allows, and the server takes it
    const card = app.entry();
    await card.expectName(user.displayName);
    await expect(card.actions()).toHaveText([
      'Reset password',
      'Change state…',
    ]);
    const dialog = new ResetPasswordDialog(page);
    await card.action('Reset password').click();
    await dialog.expectOpen();
    await dialog.passwordInput.fill('H3lpd3sk-Ch1ld-Passw0rd!');
    await dialog.forceChange.uncheck();
    await dialog.confirmButton.click();
    await app.expectToast('Password changed');
    expect(await directory.binds(user.dn, 'H3lpd3sk-Ch1ld-Passw0rd!')).toBe(
      true
    );
  });
});
