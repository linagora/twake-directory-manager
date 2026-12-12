import { exactly, LoginPage } from '../pages';
import { ADMIN, HENRY, IRIS, ORG } from '../support/accounts';
import { roleOn, serverAtLeast } from '../support/api';
import {
  DEFAULT_POLICY,
  LOCKOUT_POLICY,
  SHORT_EXPIRY_POLICY,
  type Directory,
} from '../support/directory';
import { expect, test } from '../support/fixtures';

/** The seeded default policy's name, which the card and the form name it by */
const DEFAULT_CN = DEFAULT_POLICY.split(',')[0].split('=')[1];

/**
 * Sets an account's password again, as root, and checks the overlay dated it: the expiry runs
 * from `pwdChangedTime`, which a root modify is not certain to write, and without it the account
 * is never listed.
 */
async function passwordSetNow(directory: Directory, dn: string): Promise<void> {
  await directory.setPassword(dn);
  expect(
    await directory.values(dn, 'pwdChangedTime'),
    'the ppolicy overlay did not stamp pwdChangedTime on a password set as root: set it with a ' +
      'password-modify extended operation in Directory.setPassword, or stamp pwdChangedTime there'
  ).toHaveLength(1);
}

/**
 * A password policy, an account's policy and the passwords to watch (#426): the account form's
 * Password policy, Apply a password policy… on a selection, and the Overview's Locked accounts
 * and Passwords expiring soon, each to the administrators and the helpdesk of the accounts'
 * branches. The seed's "lockout" (five failures, an hour) and "short-expiry" (a week) policies are
 * given to accounts of the test's own, in Human Resources or the tenant's organization, removed
 * after it.
 */
test.describe('PWLIST password policies applied, locked accounts and expiring passwords', () => {
  test('PWLIST-01 the account form applies a policy, which the card names', async ({
    page,
    directory,
  }) => {
    const policy = LOCKOUT_POLICY;
    const user = await directory.createUser();
    const app = await new LoginPage(page).loginAs(ADMIN, `users/${user.uid}`);
    const card = app.entry();
    await expect(card.passwordPolicy).toHaveText(
      `Password policy: ${DEFAULT_CN}`
    );

    await card.action('Edit').click();
    const form = app.form();
    const select = form.control('Password policy');
    // The default policy once, first, chosen for an account that names none
    await expect(select).toBeEnabled();
    await expect(select.locator('option').first()).toHaveText(
      `Default policy (${DEFAULT_CN})`
    );
    await expect(select).toHaveValue('');
    await select.selectOption(policy.cn);
    await form.submit();
    await app.expectToast('Saved');
    await expect
      .poll(() => directory.values(user.dn, 'pwdPolicySubentry'))
      .toEqual([policy.dn]);
    await expect(card.passwordPolicy).toHaveText(
      `Password policy: ${policy.cn}`
    );

    // Back to the default policy: the account names none
    await card.action('Edit').click();
    await expect(form.control('Password policy')).toHaveValue(policy.cn);
    await form.control('Password policy').selectOption('');
    await form.submit();
    await app.expectToast('Saved');
    await expect
      .poll(() => directory.values(user.dn, 'pwdPolicySubentry'))
      .toEqual([]);
  });

  test('PWLIST-02 Apply a password policy… applies it to each account selected', async ({
    page,
    directory,
  }) => {
    const policy = SHORT_EXPIRY_POLICY;
    const { lastName, users } = await directory.createUsers(2);
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const list = app.list();
    await list.search(lastName, 'Last name');
    await expect(list.rows).toHaveCount(2);
    await list.selectAll.check();
    await list.bulkBar
      .getByRole('button', { name: 'Apply a password policy…' })
      .click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('heading', { level: 2 })).toHaveText(
      'Apply a password policy — 2 accounts'
    );
    await panel.getByLabel('Password policy').selectOption(policy.cn);
    await panel.locator('button[type=submit]').click();
    await app.expectToast(`Policy ${policy.cn} applied to 2 accounts`);
    await expect(panel).toBeHidden();
    for (const user of users)
      expect(await directory.values(user.dn, 'pwdPolicySubentry')).toEqual([
        policy.dn,
      ]);
  });

  test('PWLIST-03 an account locked by failed sign-ins is listed, and Unlock takes it off', async ({
    page,
    directory,
  }) => {
    // Locked for an hour, dated: the lock outlasts the test
    const user = await directory.createUser({
      extra: { pwdPolicySubentry: LOCKOUT_POLICY.dn },
    });
    const login = new LoginPage(page);
    await login.failSignIns(user, 5);
    await expect
      .poll(() => directory.values(user.dn, 'pwdAccountLockedTime'))
      .toHaveLength(1);

    const app = await login.loginAs(ADMIN);
    await expect(
      app.lockedAccounts.getByRole('heading', { level: 2 })
    ).toHaveText(/^Locked accounts \(\d+\)$/);
    const row = app.passwordRow(app.lockedAccounts, user.displayName);
    await expect(row.getByRole('cell')).toHaveText([
      user.displayName,
      user.uid,
      user.mail ?? '',
      /\d/,
      '5',
    ]);
    // No action on the row: Unlock is on the card, one click away
    await expect(row.getByRole('button')).toHaveCount(0);
    await row.getByRole('link', { name: user.displayName }).click();
    const card = app.entry();
    // The heading says the lock after the name
    await expect(card.lockedTag).toHaveText('Locked');
    await expect(card.heading).toHaveText(
      exactly(`${user.displayName} Locked`)
    );
    // Before ldap-rest 2.6.2, Unlock also deleted pwdFailureTime, which OpenLDAP 2.6 refuses
    test.skip(
      !(await serverAtLeast(page, '2.6.2')),
      'Unlock fails on this server (linagora/ldap-rest 3d32c462)'
    );
    await card.action('Unlock').click();
    await app.expectToast(
      `${user.displayName} is unlocked and can sign in again.`
    );
    // The card, drawn again, no longer says it
    await card.expectName(user.displayName);
    await expect(card.lockedTag).toHaveCount(0);
    await app.open('');
    await expect(
      app.lockedAccounts.getByRole('heading', { level: 2 })
    ).toBeVisible();
    await expect(
      app.passwordRow(app.lockedAccounts, user.displayName)
    ).toHaveCount(0);
  });

  test('PWLIST-04 a password expiring within the warning period is listed and said on the card', async ({
    page,
    directory,
  }) => {
    // A week, within the server's 14 days
    const user = await directory.createUser({
      extra: { pwdPolicySubentry: SHORT_EXPIRY_POLICY.dn },
    });
    await passwordSetNow(directory, user.dn);
    const app = await new LoginPage(page).loginAs(ADMIN);
    await expect(app.expiringPasswords).toContainText(
      'Within the next 14 days.'
    );
    const row = app.passwordRow(app.expiringPasswords, user.displayName);
    await expect(row.getByRole('cell')).toHaveText([
      user.displayName,
      user.uid,
      user.mail ?? '',
      /\d/,
    ]);
    await row.getByRole('link', { name: user.displayName }).click();
    await expect(app.entry().passwordExpiry).toHaveText(
      /^Password expires on /
    );
  });

  test('PWLIST-05 a local administrator and a helpdesk see their branches only, a reader neither list', async ({
    page,
    directory,
    tenant,
    loginInNewContext,
  }) => {
    const lockout = LOCKOUT_POLICY;
    const short = SHORT_EXPIRY_POLICY;
    // In the tenant's organization and in Human Resources, one locked and one expiring each
    const ours = await directory.createUser({
      org: tenant.org,
      prefix: 'locked',
      extra: { pwdPolicySubentry: lockout.dn },
    });
    const theirs = await directory.createUser({
      prefix: 'locked',
      extra: { pwdPolicySubentry: lockout.dn },
    });
    const oursSoon = await directory.createUser({
      org: tenant.org,
      prefix: 'soon',
      extra: { pwdPolicySubentry: short.dn },
    });
    const theirsSoon = await directory.createUser({
      prefix: 'soon',
      extra: { pwdPolicySubentry: short.dn },
    });
    for (const user of [oursSoon, theirsSoon])
      await passwordSetNow(directory, user.dn);
    const login = new LoginPage(page);
    for (const user of [ours, theirs]) {
      await login.failSignIns(user, 5);
      await expect
        .poll(() => directory.values(user.dn, 'pwdAccountLockedTime'))
        .toHaveLength(1);
    }

    // The tenant's administrator: their organization's accounts, and no other
    const local = await loginInNewContext(tenant.admin);
    await expect(
      local.lockedAccounts.getByRole('heading', { level: 2 })
    ).toHaveText('Locked accounts (1)');
    await expect(
      local.passwordRow(local.lockedAccounts, ours.displayName)
    ).toHaveCount(1);
    await expect(
      local.expiringPasswords.getByRole('heading', { level: 2 })
    ).toHaveText('Passwords expiring soon (1)');
    await expect(
      local.passwordRow(local.expiringPasswords, oursSoon.displayName)
    ).toHaveCount(1);

    // A reader of Human Resources: neither list. On the floor of the range iris holds no branch
    // and the Overview says she administers nothing: neither list there either
    const reader = await loginInNewContext(IRIS);
    await expect(reader.main.locator('.dc-dashboard')).toBeVisible();
    await expect(reader.lockedAccounts).toHaveCount(0);
    await expect(reader.expiringPasswords).toHaveCount(0);

    // The helpdesk of Human Resources: its accounts, not the tenant's. The roles from ldap-rest
    // 2.10.0; on the floor of the range, henry holds nothing
    const helpdesk = await loginInNewContext(HENRY);
    test.skip(
      (await roleOn(helpdesk.page, ORG.humanResources)) !== 'helpdesk',
      'no helpdesk role on this server'
    );
    await expect(
      helpdesk.passwordRow(helpdesk.lockedAccounts, theirs.displayName)
    ).toHaveCount(1);
    await expect(
      helpdesk.passwordRow(helpdesk.expiringPasswords, theirsSoon.displayName)
    ).toHaveCount(1);
    await expect(
      helpdesk.passwordRow(helpdesk.lockedAccounts, ours.displayName)
    ).toHaveCount(0);
    await expect(
      helpdesk.passwordRow(helpdesk.expiringPasswords, oursSoon.displayName)
    ).toHaveCount(0);
  });
});
