import type { Page } from '@playwright/test';

import { AddToGroupsDialog, type ConsolePage, LoginPage } from '../pages';
import { ADMIN } from '../support/accounts';
import { callApi, servesRuleGroups } from '../support/api';
import { uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

/** The rule's section of the group form open in the panel */
const membership = (page: Page) =>
  page.getByRole('dialog').locator('[data-rule]');

/** The card's sentence saying the rule */
const notice = (app: ConsolePage) => app.main.locator('[data-notice]');

/** A rule of an organization and its sub-organizations, as the server stores it */
const ofOrganization = (dn: string): string =>
  JSON.stringify({
    match: 'all',
    conditions: [{ field: 'organization', value: dn, subOrganizations: true }],
  });

test.describe('RULE groups whose members follow a rule (#428)', () => {
  test('RULE-01 a local administrator keeps a group from a rule on their organization', async ({
    page,
    directory,
    tenant,
  }) => {
    const first = await directory.createUser({ org: tenant.org, prefix: 'rl' });
    const second = await directory.createUser({
      org: tenant.org,
      prefix: 'rl',
    });
    const cn = `qa-rule-${uniquePart()}`;
    directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(tenant.admin, 'groups');
    test.skip(!(await servesRuleGroups(page)), 'no rule groups on this server');

    await app.list().newButton.click();
    const form = app.form();
    await form.expectOpen('New group');
    await form.fill('Name', cn);
    await form.pick('Department', tenant.org.name.slice(0, 6), tenant.org.path);
    const rule = membership(page);
    await expect(rule.getByLabel('Chosen by hand')).toBeChecked();
    await rule.getByLabel('From a rule').check();
    await expect(
      page.getByRole('dialog').locator('[data-field="member"]')
    ).toBeHidden();
    await expect(rule.getByLabel('Field of condition 1')).toHaveValue(
      'organization'
    );
    await rule
      .getByLabel('Department, condition 1')
      .selectOption(tenant.org.dn);
    await expect(rule.getByLabel('Sub-organizations included')).toBeChecked();
    await rule.getByRole('button', { name: 'Add a condition' }).click();
    await rule.getByLabel('Field of condition 2').selectOption('state');
    await rule.getByLabel('Status, condition 2').selectOption('enabled');
    await rule.getByRole('button', { name: 'Check' }).click();
    // The tenant's administrator and the two accounts made for the test, active
    await expect(rule.locator('[data-rule-count]')).toHaveText(
      '3 accounts match'
    );
    await expect(rule.locator('[data-rule-names] li')).toContainText([
      first.displayName,
    ]);
    await form.submit();

    await app.expectToast(`${cn} created`);
    const card = app.entry();
    await card.expectName(cn);
    await expect(notice(app)).toHaveText(
      `Members from a rule: Department is ${tenant.org.name}, sub-organizations included; Status is Active`
    );
    const members = card.relatedLinks('Members');
    await expect(members.filter({ hasText: second.uid })).toHaveCount(1);
    await expect(members.filter({ hasText: tenant.admin.uid })).toHaveCount(1);
    // The server keeps the members: no hand edit is offered
    await expect(
      app.main.getByRole('button', {
        name: new RegExp(`^Remove .* from ${cn}$`),
      })
    ).toHaveCount(0);
    await expect(app.main.locator('[data-add-members]')).toHaveCount(0);

    // An account of the organization activated afterwards joins the group,
    // and leaves it once disabled: the server follows the changes made
    // through it (the account is written to the directory directly, which
    // it does not follow, then its state changed through the API).
    const late = await directory.createUser({
      org: tenant.org,
      prefix: 'late',
      status: 'disabled',
    });
    const setState = async (state: string): Promise<void> => {
      const answer = await callApi(
        page,
        'POST',
        `/api/v1/ldap/users/${late.uid}/status`,
        { state }
      );
      expect(answer.status, `state ${state}`).toBeLessThan(300);
    };
    // The server updates the members after it answered: the card is read
    // again until they follow.
    const followed = async (count: number): Promise<void> => {
      await expect(async () => {
        await app.reload();
        await expect(members.filter({ hasText: late.uid })).toHaveCount(count, {
          timeout: 2_000,
        });
      }).toPass({ timeout: 30_000 });
    };
    await expect(members.filter({ hasText: late.uid })).toHaveCount(0);
    await setState('enabled');
    await followed(1);
    await setState('disabled');
    await followed(0);
    await expect(members.filter({ hasText: second.uid })).toHaveCount(1);
  });

  test('RULE-02 a local administrator cannot save a rule reaching beyond their organizations', async ({
    page,
    directory,
    tenant,
  }) => {
    const cn = `qa-rule-${uniquePart()}`;
    const dn = directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(tenant.admin, 'groups');
    test.skip(!(await servesRuleGroups(page)), 'no rule groups on this server');

    await app.list().newButton.click();
    const form = app.form();
    await form.expectOpen('New group');
    await form.fill('Name', cn);
    await form.pick('Department', tenant.org.name.slice(0, 6), tenant.org.path);
    const rule = membership(page);
    await rule.getByLabel('From a rule').check();
    await rule.getByLabel('Field of condition 1').selectOption('mailDomain');
    await rule.getByLabel('Mail domain, condition 1').fill('example.com');
    await form.submit();

    // A rule naming no organization is the global administrator's to save
    await app.expectToast('Not saved: see the highlighted field', true);
    await expect(rule.locator('[data-rule-error]')).toHaveText(
      /^You may not save this rule/
    );
    await expect(form.dialog).toBeVisible();
    expect(await directory.exists(dn)).toBe(false);
  });

  test('RULE-03 a rule group turned back into a group chosen by hand keeps its members', async ({
    page,
    directory,
    tenant,
  }) => {
    const member = await directory.createUser({
      org: tenant.org,
      prefix: 'rl',
    });
    const cn = `qa-rule-${uniquePart()}`;
    directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    test.skip(!(await servesRuleGroups(page)), 'no rule groups on this server');
    const created = await callApi(page, 'POST', '/api/v1/ldap/groups', {
      cn,
      twakeDepartmentLink: tenant.org.dn,
      twakeMembershipRule: ofOrganization(tenant.org.dn),
    });
    expect(created.status, 'POST /api/v1/ldap/groups').toBeLessThan(300);

    await app.openEntry(`groups/${cn}`);
    const card = app.entry();
    await expect(notice(app)).toHaveText(
      `Members from a rule: Department is ${tenant.org.name}, sub-organizations included`
    );
    await card.action('Edit').click();
    const form = app.form();
    await form.expectOpen(`Edit — ${cn}`);
    const rule = membership(page);
    await expect(rule.getByLabel('From a rule')).toBeChecked();
    await rule.getByLabel('Chosen by hand').check();
    await expect(
      page.getByRole('dialog').locator('[data-field="member"]')
    ).toBeVisible();
    await form.submit();
    await app.expectToast('Saved');

    await expect(notice(app)).toHaveCount(0);
    await expect(
      card.relatedLinks('Members').filter({ hasText: member.uid })
    ).toHaveCount(1);
    // Chosen by hand again: its members are the console's to change
    await expect(
      app.main.getByRole('button', { name: `Remove ${member.uid} from ${cn}` })
    ).toHaveCount(1);
  });

  test('RULE-04 the condition the server refuses is highlighted, on Check and on Save', async ({
    page,
    directory,
    tenant,
  }) => {
    const cn = `qa-rule-${uniquePart()}`;
    const dn = directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    test.skip(!(await servesRuleGroups(page)), 'no rule groups on this server');

    await app.list().newButton.click();
    const form = app.form();
    await form.expectOpen('New group');
    await form.fill('Name', cn);
    await form.pick('Department', tenant.org.name.slice(0, 6), tenant.org.path);
    const rule = membership(page);
    await rule.getByLabel('From a rule').check();
    await rule
      .getByLabel('Department, condition 1')
      .selectOption(tenant.org.dn);
    await rule.getByRole('button', { name: 'Add a condition' }).click();
    await rule.getByLabel('Field of condition 2').selectOption('mailDomain');
    // Not a domain name: the server refuses condition 2 (invalidRule)
    const domain = rule.getByLabel('Mail domain, condition 2');
    await domain.fill('nowhere');
    const department = rule.getByLabel('Department, condition 1');

    await rule.getByRole('button', { name: 'Check' }).click();
    await expect(rule.locator('[data-rule-error]')).toHaveText(
      /^Invalid membership rule/
    );
    await expect(domain).toHaveAttribute('aria-invalid', 'true');
    await expect(domain).toBeFocused();
    await expect(department).not.toHaveAttribute('aria-invalid', 'true');

    await form.submit();
    await app.expectToast('Not saved: see the highlighted field', true);
    await expect(domain).toHaveAttribute('aria-invalid', 'true');
    await expect(domain).toBeFocused();
    await expect(department).not.toHaveAttribute('aria-invalid', 'true');
    expect(await directory.exists(dn)).toBe(false);
  });

  test('RULE-05 an account’s card offers no hand edit of its rule groups (#454)', async ({
    page,
    directory,
    tenant,
  }) => {
    // The rule takes in the accounts of a sub-organization of its own: one
    // account in it, one beside it in the tenant's organization.
    const branch = await directory.createOrganization({
      parent: tenant.org.dn,
      name: 'Rule',
    });
    const member = await directory.createUser({ org: branch, prefix: 'rl' });
    const outsider = await directory.createUser({
      org: tenant.org,
      prefix: 'rl',
    });
    // A stem both groups share: the search finds them alone.
    const stem = `qa-rule-${uniquePart()}`;
    const cn = `${stem}-ruled`;
    directory.trackGroup(cn);
    const app = await new LoginPage(page).loginAs(ADMIN, 'groups');
    test.skip(!(await servesRuleGroups(page)), 'no rule groups on this server');
    const created = await callApi(page, 'POST', '/api/v1/ldap/groups', {
      cn,
      twakeDepartmentLink: branch.dn,
      twakeMembershipRule: ofOrganization(branch.dn),
    });
    expect(created.status, 'POST /api/v1/ldap/groups').toBeLessThan(300);
    // Chosen by hand, the control the search does offer
    const chosen = await directory.createGroup({
      org: tenant.org,
      prefix: stem,
    });

    const card = await app.openEntry(`users/${member.uid}`);
    // Said to follow its rule, without the × the server would refuse
    const chip = card
      .related('Groups')
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: cn, exact: true }) });
    await expect(chip).toHaveCount(1);
    // After its type, when it has one
    await expect(chip.locator('.dc-relation-note')).toHaveText(
      /· Member through its rule$/
    );
    await expect(card.leaveGroup(cn)).toHaveCount(0);

    // Nor is it offered by Add to a group… to an account the rule leaves out
    const other = await app.openEntry(`users/${outsider.uid}`);
    await other.addToGroup().click();
    const dialog = new AddToGroupsDialog(page);
    await dialog.expectOpen();
    await dialog.search.fill(stem);
    await expect(dialog.option(chosen.cn)).toHaveCount(1);
    await expect(dialog.option(cn)).toHaveCount(0);
  });
});
