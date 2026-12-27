import { BulkPasswordsDialog, LoginPage, readDownload } from '../pages';
import { ADMIN, HENRY } from '../support/accounts';
import { TRANSIT, uniquePart } from '../support/directory';
import { env } from '../support/env';
import { expect, test } from '../support/fixtures';

/**
 * Reset passwords…, on a list's selection (#412): a password generated for each account, shown
 * once in one panel, to download as `passwords.csv`. The accounts are the test's own, created in
 * Human Resources, in the tenant's organization, or waiting in transit; the seeded ones are not
 * touched. Whether an account must change its password is read in the directory (`pwdReset`):
 * nothing asks for the change at sign-in on the QA stack, whose default policy sets no
 * `pwdMustChange` and whose Dex reads no password policy control (#429).
 */
test.describe('LIST Reset passwords… on a selection', () => {
  test('LIST-21 admin resets three accounts: each signs in with the password shown, and the file holds them', async ({
    page,
    directory,
    loginInNewContext,
  }) => {
    const { lastName, users } = await directory.createUsers(3);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(3);
    await list.selectAll.check();
    await list.bulkBar
      .getByRole('button', { name: 'Reset passwords…' })
      .click();

    const dialog = new BulkPasswordsDialog(page);
    await dialog.expectOpen('Reset the passwords of 3 accounts');
    await expect(dialog.paragraphs.first()).toHaveText(
      'A new password is generated for each account and shown once.'
    );
    await expect(dialog.forceChange).toBeChecked();
    await expect(dialog.confirmButton).toHaveText('Reset 3 passwords');
    await dialog.reset();
    await app.expectToast('3 passwords reset');
    await expect(dialog.rows).toHaveCount(3);
    await expect(dialog.dialog).toContainText(
      'These passwords are shown once: keep them safe, and once handed out delete the file and clear them from the clipboard history.'
    );

    const shown = await dialog.passwords();
    for (const user of users) {
      const password = shown.get(user.uid) ?? '';
      expect(password, user.uid).not.toBe('');
      expect(await directory.binds(user.dn, password), user.uid).toBe(true);
      expect(await directory.binds(user.dn, env.password), user.uid).toBe(
        false
      );
      expect(await directory.values(user.dn, 'pwdReset')).toEqual(['TRUE']);
      // Hashed by the directory (olcPPolicyHashCleartext): ldap-rest writes it as given
      const [stored] = await directory.values(user.dn, 'userPassword');
      expect(/^\{[A-Z0-9-]+\}/.test(stored ?? ''), user.uid).toBe(true);
    }

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.downloadButton.click(),
    ]);
    expect(download.suggestedFilename()).toBe('passwords.csv');
    const lines = (await readDownload(download)).split('\r\n');
    expect(lines[0]).toBe('﻿uid,displayName,mail,password');
    expect(lines.slice(1, -1).sort()).toEqual(
      users
        .map(
          user =>
            `${user.uid},${user.displayName},${user.mail},${shown.get(user.uid)}`
        )
        .sort()
    );
    // Downloaded: Done closes without asking.
    await dialog.doneButton.click();
    await expect(dialog.dialog).toBeHidden();
    await expect(list.bulkBar).toBeHidden();

    // Signed in on Dex with the password shown.
    const first = users[0];
    const signedIn = await loginInNewContext({
      ...first,
      password: shown.get(first.uid) ?? '',
    });
    await expect(signedIn.banner).toBeVisible();
  });

  test('LIST-22 closing the passwords neither downloaded nor copied asks first', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser({
      lastName: `Reset${uniquePart()}`,
    });
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(user.uid, 'Identifier');
    await list.rowCheckbox(user.uid).check();
    await list.bulkBar
      .getByRole('button', { name: 'Reset passwords…' })
      .click();

    const dialog = new BulkPasswordsDialog(page);
    await dialog.expectOpen('Reset the password of 1 account');
    await dialog.reset();
    await dialog.doneButton.click();
    await expect(dialog.leavePrompt).toBeVisible();
    await expect(dialog.leavePrompt).toContainText(
      'Close? The passwords will not be shown again.'
    );
    await dialog.leaveBack.click();
    await expect(dialog.leavePrompt).toBeHidden();
    await expect(dialog.doneButton).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog.leavePrompt).toBeVisible();
    await expect(dialog.rows).toHaveCount(1);
    await dialog.leaveClose.click();
    await expect(dialog.dialog).toBeHidden();
    expect(await directory.values(user.dn, 'pwdReset')).toEqual(['TRUE']);
  });

  test('LIST-23 a local administrator resets the accounts of their organization, one not theirs left out', async ({
    page,
    directory,
    tenant,
  }) => {
    // The tenant stands for sophie.martin, whose Sales the scope cases read whole: two accounts
    // of their organization, and one waiting in transit, which every administrator lists and only
    // the global one changes.
    const lastName = `Reset${uniquePart()}`;
    const alice = await directory.createUser({
      org: tenant.org,
      prefix: 'alice',
      lastName,
    });
    const bob = await directory.createUser({
      org: tenant.org,
      prefix: 'bob',
      lastName,
    });
    const carol = await directory.createUser({
      org: TRANSIT,
      prefix: 'carol',
      lastName,
    });
    const app = await new LoginPage(page).loginAs(tenant.admin, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(3);

    // alice and carol: offered, carol left out and counted.
    await list.rowCheckbox(alice.uid).check();
    await list.rowCheckbox(carol.uid).check();
    await list.bulkBar
      .getByRole('button', { name: 'Reset passwords…' })
      .click();
    const dialog = new BulkPasswordsDialog(page);
    await dialog.expectOpen('Reset the password of 1 account');
    await expect(dialog.paragraphs.first()).toHaveText(
      '1 account whose password you may not set is left out.'
    );
    await dialog.cancelButton.click();
    await expect(dialog.dialog).toBeHidden();
    expect(await directory.binds(carol.dn, env.password)).toBe(true);
    expect(await directory.binds(alice.dn, env.password)).toBe(true);

    // alice and bob: both theirs, both reset.
    await list.rowCheckbox(carol.uid).uncheck();
    await list.rowCheckbox(bob.uid).check();
    await list.bulkBar
      .getByRole('button', { name: 'Reset passwords…' })
      .click();
    await dialog.expectOpen('Reset the passwords of 2 accounts');
    await expect(dialog.paragraphs.first()).toHaveText(
      'A new password is generated for each account and shown once.'
    );
    await dialog.reset();
    await app.expectToast('2 passwords reset');
    const shown = await dialog.passwords();
    expect([...shown.keys()].sort()).toEqual([alice.uid, bob.uid].sort());
    for (const user of [alice, bob]) {
      expect(await directory.binds(user.dn, shown.get(user.uid) ?? '')).toBe(
        true
      );
      expect(await directory.values(user.dn, 'pwdReset')).toEqual(['TRUE']);
    }
    expect(await directory.binds(carol.dn, env.password)).toBe(true);
    await dialog.doneButton.click();
    await dialog.leaveClose.click();
    await expect(dialog.dialog).toBeHidden();
  });

  test('LIST-24 the helpdesk of Human Resources resets accounts of it, the one action offered', async ({
    page,
    directory,
  }) => {
    const { lastName, users } = await directory.createUsers(2);
    const app = await new LoginPage(page).loginAs(HENRY, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(2);
    await list.selectAll.check();
    await expect(list.bulkBar.getByRole('button')).toHaveText([
      'Export selection',
      'Reset passwords…',
    ]);
    await list.bulkBar
      .getByRole('button', { name: 'Reset passwords…' })
      .click();
    const dialog = new BulkPasswordsDialog(page);
    await dialog.expectOpen('Reset the passwords of 2 accounts');
    await dialog.forceChange.uncheck();
    await dialog.reset();
    await app.expectToast('2 passwords reset');
    const shown = await dialog.passwords();
    for (const user of users) {
      expect(await directory.binds(user.dn, shown.get(user.uid) ?? '')).toBe(
        true
      );
      // No change asked for: the flag is cleared.
      expect(await directory.values(user.dn, 'pwdReset')).not.toContain('TRUE');
    }
    await dialog.doneButton.click();
    await dialog.leaveClose.click();
    await expect(dialog.dialog).toBeHidden();
  });
});
