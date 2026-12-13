import { ConfirmDialog, LoginPage } from '../pages';
import { ADMIN } from '../support/accounts';
import { callApi, inTrash, purgeTrashed, trashOf } from '../support/api';
import { HUMAN_RESOURCES, uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

test.describe('TRASH deleted items (#423)', () => {
  test.beforeEach(async ({ page }) => {
    // The stack keeps a trash, as a deployment may: one that keeps none has no Deleted items.
    await new LoginPage(page).loginAs(ADMIN);
    test.skip(!(await trashOf(page))?.watchedBases, 'no trash on this server');
  });

  test('TRASH-01 a deleted account is restored with its groups', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser();
    const group = await directory.createGroup({ members: [user] });
    const app = await new LoginPage(page).loginAs(ADMIN, `users/${user.uid}`);
    const confirm = new ConfirmDialog(page);
    await app.entry().perform('Delete');
    await expect(confirm.paragraphs.nth(1)).toContainText(
      'It can be restored from Deleted items for 30 days.'
    );
    await confirm.confirm();
    await app.expectToast('Deleted');
    expect(await directory.exists(user.dn)).toBe(false);
    expect(await inTrash(page, user.dn)).toBe(true);

    await app.navItem('Deleted items').click();
    await expect(app.mainHeading).toHaveText('Deleted items');
    const row = page.locator(`[data-trashed^="uid=${user.uid},"]`);
    await expect(row.locator('td').first()).toContainText(user.displayName);
    await expect(row.locator('td').nth(2)).toHaveText(HUMAN_RESOURCES.name);

    await row
      .getByRole('button', { name: `Restore ${user.displayName}` })
      .click();
    await confirm.expectOpen(`Restore ${user.displayName}?`);
    await expect(confirm.paragraphs).toHaveText([
      `${user.displayName} goes back to ${HUMAN_RESOURCES.name}.`,
      'Groups and roles are put back.',
    ]);
    await confirm.confirm();
    await app.expectToast(`Restored: ${user.displayName}`);
    // The card of the account restored, in its group again
    const card = app.entry();
    await card.expectName(user.displayName);
    await expect(card.relatedLinks('Groups')).toHaveText([group.cn]);
    expect(await directory.exists(user.dn)).toBe(true);
  });

  test('TRASH-02 a deleted account is deleted for good', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser();
    const app = await new LoginPage(page).loginAs(ADMIN, `users/${user.uid}`);
    const confirm = new ConfirmDialog(page);
    await app.entry().perform('Delete');
    await confirm.confirm();
    await app.expectToast('Deleted');

    await app.open('deleted-items');
    const row = page.locator(`[data-trashed^="uid=${user.uid},"]`);
    await row
      .getByRole('button', { name: `Delete for good: ${user.displayName}` })
      .click();
    await confirm.expectOpen(`Delete ${user.displayName} for good?`);
    await confirm.confirm();
    await app.expectToast(`Deleted for good: ${user.displayName}`);
    await expect(row).toHaveCount(0);
    expect(await inTrash(page, user.dn)).toBe(false);
  });

  test('TRASH-03 an address a deleted account holds is said to be kept in the trash', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser();
    const app = await new LoginPage(page).loginAs(ADMIN, 'users');
    const deleted = await callApi(
      page,
      'DELETE',
      `/api/v1/ldap/users/${encodeURIComponent(user.uid)}`
    );
    expect(deleted.status).toBe(200);
    expect(await inTrash(page, user.dn)).toBe(true);

    await app.list().newButton.click();
    const form = app.form();
    await form.expectOpen('New user');
    await form.fillAll({
      'Employee ID': `E-${uniquePart()}`,
      'Last name': 'Trash',
      'First name': 'Kept',
      'Full name': 'Kept Trash',
    });
    await form.pick('Department', 'Human', 'Human Resources');
    await form.fill('Email', user.mail);
    await form.submit();
    // The server names the trashed holder to whoever may restore or purge it (linagora/ldap-rest#942)
    await app.expectToast('Not saved: see the highlighted field', true);
    await expect(form.error('Email')).toHaveText(
      `“${user.mail}” belongs to a deleted entry kept in Deleted items: delete that entry for good there to use “${user.mail}” again.`
    );
    // Its own account: purged, so that the trash does not fill up across runs.
    await purgeTrashed(page, user.dn);
  });
});
