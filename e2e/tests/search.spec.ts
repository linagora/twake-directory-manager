import { LoginPage } from '../pages';
import { ADMIN } from '../support/accounts';
import { uniquePart } from '../support/directory';
import { expect, test } from '../support/fixtures';

/** A text as a regular expression matches it, its dots and the like escaped */
const literal = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The search of the header (#414): one box for the accounts, the groups and the organizations,
 * a drop-down of a few matches of each kind. The entries found are the test's own, named with
 * a unique part, in its tenant's organization or in Human Resources: the seed is only read.
 */
test.describe('SEARCH the directory from the header', () => {
  test('SEARCH-01 admin finds an account, a group and an organization, and opens each', async ({
    page,
    directory,
    tenant,
  }) => {
    const token = `Srch${uniquePart()}`;
    const user = await directory.createUser({
      org: tenant.org,
      prefix: 'finn',
      lastName: token,
    });
    const group = await directory.createGroup({
      org: tenant.org,
      prefix: token.toLowerCase(),
    });
    const org = await directory.createOrganization({
      parent: tenant.org.dn,
      name: token,
    });
    const app = await new LoginPage(page).loginAs(ADMIN);

    await app.searchDirectory(token.toLowerCase());
    const person = app.searchSection('People').getByRole('option');
    await expect(person).toHaveCount(1);
    await expect(person).toContainText(user.displayName);
    await expect(person).toContainText(user.mail);
    const found = app.searchSection('Groups').getByRole('option');
    await expect(found).toHaveCount(1);
    await expect(found).toContainText(group.cn);
    const unit = app.searchSection('Organizations').getByRole('option');
    await expect(unit).toHaveCount(1);
    await expect(unit).toContainText(org.name);
    await expect(unit).toContainText(org.path);

    // Each match opens its card, the box emptied and closed.
    await person.click();
    await expect(page).toHaveURL(
      new RegExp(`#/users/${literal(encodeURIComponent(user.uid))}$`)
    );
    await expect(app.entry().heading).toContainText(user.displayName);
    await expect(app.search).toHaveValue('');
    await expect(app.searchResults).toBeHidden();

    await app.searchDirectory(token.toLowerCase());
    await app.searchSection('Groups').getByRole('option').click();
    await expect(page).toHaveURL(
      new RegExp(`#/groups/${literal(encodeURIComponent(group.cn))}$`)
    );
    await expect(app.entry().heading).toContainText(group.cn);

    await app.searchDirectory(token.toLowerCase());
    await app.searchSection('Organizations').getByRole('option').click();
    await expect(page).toHaveURL(
      new RegExp(`#/organizations/${literal(encodeURIComponent(org.dn))}$`)
    );
    await expect(app.organizations().card.heading).toHaveText(org.name);
  });

  test("SEARCH-02 a tenant's local administrator does not find an account outside their branches", async ({
    page,
    directory,
    tenant,
    loginInNewContext,
  }) => {
    const lastName = `Srch${uniquePart()}`;
    const mine = await directory.createUser({
      org: tenant.org,
      prefix: 'mine',
      lastName,
    });
    // In Human Resources, which the tenant's administrator does not read.
    const other = await directory.createUser({ prefix: 'other', lastName });

    const app = await new LoginPage(page).loginAs(tenant.admin);
    await app.searchDirectory(lastName.toLowerCase());
    const people = app.searchSection('People').getByRole('option');
    await expect(people).toHaveCount(1);
    await expect(people).toContainText(mine.displayName);
    await expect(app.searchResults).not.toContainText(other.displayName);

    // The control: admin finds both.
    const admin = await loginInNewContext(ADMIN);
    await admin.searchDirectory(lastName.toLowerCase());
    await expect(admin.searchSection('People').getByRole('option')).toHaveCount(
      2
    );
  });

  test('SEARCH-03 the keyboard: / focuses the box, the arrows walk the matches, Escape gives the focus back, Enter opens', async ({
    page,
    directory,
    tenant,
  }) => {
    // Two first names, so that the name an option shows says which account
    // Enter opens.
    const part = uniquePart(8);
    const lastName = part.charAt(0).toUpperCase() + part.slice(1);
    const users = [
      await directory.createUser({
        org: tenant.org,
        prefix: 'key',
        firstName: 'Kim',
        lastName,
      }),
      await directory.createUser({
        org: tenant.org,
        prefix: 'key',
        firstName: 'Lou',
        lastName,
      }),
    ];
    const app = await new LoginPage(page).loginAs(ADMIN);
    const nav = app.navItem('Users');
    await nav.focus();
    await page.keyboard.press('/');
    await expect(app.search).toBeFocused();
    // The `/` is taken, not typed into the box.
    await expect(app.search).toHaveValue('');
    await page.keyboard.type(lastName.toLowerCase());
    await expect(app.searchResults).not.toContainText('Searching…');
    const options = app.searchSection('People').getByRole('option');
    await expect(options).toHaveCount(2);
    await expect(app.search).toHaveAttribute('aria-expanded', 'true');
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(app.search).toHaveAttribute(
      'aria-activedescendant',
      (await options.nth(1).getAttribute('id')) ?? ''
    );

    // Escape closes the drop-down and gives the focus back to Users.
    await page.keyboard.press('Escape');
    await expect(app.searchResults).toBeHidden();
    await expect(app.search).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeFocused();

    // Back in the box, ArrowDown opens the matches again; Enter opens the
    // one the arrows reached.
    await page.keyboard.press('/');
    await expect(app.search).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(options).toHaveCount(2);
    await page.keyboard.press('ArrowDown');
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
    const name = (
      (await options.nth(1).locator('.dc-global-search-name').textContent()) ??
      ''
    ).trim();
    const chosen = users.find(user => user.displayName === name);
    expect(chosen, `${name} is one of the accounts created`).toBeDefined();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(
      new RegExp(`#/users/${literal(encodeURIComponent(chosen?.uid ?? ''))}$`)
    );
    await expect(app.entry().heading).toContainText(name);
  });
});
