import { ConfirmDialog, LoginPage } from '../pages';
import { ADMIN } from '../support/accounts';
import { trashOf } from '../support/api';
import { HUMAN_RESOURCES } from '../support/directory';
import { expect, test } from '../support/fixtures';

const TRASH = 'ou=trash,dc=example,dc=com';

test.describe('TRASH deleted items (#423)', () => {
  test.beforeEach(async ({ page }) => {
    // The stack keeps a trash from the ldap-rest that says which deletes it keeps; the run
    // on the floor of the range has none.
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
    expect(await directory.exists(`uid=${user.uid},${TRASH}`)).toBe(true);

    await app.navItem('Deleted items').click();
    await expect(app.mainHeading).toHaveText('Deleted items');
    const row = page.locator(`[data-trashed="uid=${user.uid}"]`);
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
    const row = page.locator(`[data-trashed="uid=${user.uid}"]`);
    await row
      .getByRole('button', { name: `Delete ${user.displayName} for good` })
      .click();
    await confirm.expectOpen(`Delete ${user.displayName} for good?`);
    await confirm.confirm();
    await app.expectToast(`Deleted for good: ${user.displayName}`);
    await expect(row).toHaveCount(0);
    expect(await directory.exists(`uid=${user.uid},${TRASH}`)).toBe(false);
  });
});
