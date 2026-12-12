import { LoginPage, PostponeDialog } from '../pages';
import { ADMIN, ERIC } from '../support/accounts';
import {
  serverSchedulesLifecycle,
  upcomingCarriesOrganization,
} from '../support/api';
import { expect, test } from '../support/fixtures';

/** Today plus `days`, in UTC, as a date input takes it: the server counts UTC days */
function utcDate(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/** A date input's day, as the directory stores it */
function stored(date: string): string {
  return `${date.replace(/-/g, '')}000000Z`;
}

/** A date input's day, as the console says it in English: the day stored, in UTC */
function said(date: string): string {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

const SKIP = 'ldap-rest before 2.10.0 schedules no disable nor deletion (#427)';
/** The stack's users' organization link, which a row action is judged by */
const LINK = 'twakeDepartmentLink';
const UNLINKED =
  'the upcoming list carries no organization before linagora/ldap-rest#909: no row action';
const LINKED =
  'the upcoming list carries the organization (linagora/ldap-rest#909)';

test.describe('LIFE scheduled disables and deletions', () => {
  test('LIFE-01 a disable date set on the form is said on the card and listed in Upcoming', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser();
    const app = await new LoginPage(page).loginAs(ADMIN, `users/${user.uid}`);
    test.skip(!(await serverSchedulesLifecycle(page)), SKIP);
    const tomorrow = utcDate(1);

    await app.entry().action('Edit').click();
    const form = app.form();
    await expect(form.hint('Disable date')).toHaveText(
      'A date from today onwards'
    );
    // As the deletion date: not in the past
    await form.fill('Disable date', utcDate(-1));
    await form.submit();
    await expect(form.error('Disable date')).toHaveText(
      'Expected a date not earlier than today'
    );
    await form.fill('Disable date', tomorrow);
    await form.submit();
    await app.expectToast('Saved');
    await expect
      .poll(() => directory.values(user.dn, 'twakeDisableDate'))
      .toEqual([stored(tomorrow)]);

    // near the state, under the name
    const card = app.entry();
    await expect(card.scheduled).toHaveText([
      `Will be disabled on ${said(tomorrow)}`,
    ]);

    await app.open('');
    await expect(
      app.upcoming.getByRole('heading', { name: 'Upcoming', level: 2 })
    ).toBeVisible();
    const row = app.upcomingRow('To be disabled', user.displayName);
    await expect(row.getByRole('cell').nth(1)).toHaveText(said(tomorrow));
    await row.getByRole('link', { name: user.displayName }).click();
    await app.entry().expectName(user.displayName);
  });

  test('LIFE-02 Postpone… moves a date, Cancel takes it off', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser({
      extra: {
        twakeDisableDate: stored(utcDate(2)),
        twakeDeletionDate: stored(utcDate(20)),
      },
    });
    const app = await new LoginPage(page).loginAs(ADMIN);
    test.skip(!(await serverSchedulesLifecycle(page)), SKIP);
    test.skip(!(await upcomingCarriesOrganization(page, LINK)), UNLINKED);

    const disable = app.upcomingRow('To be disabled', user.displayName);
    await expect(disable.getByRole('cell').nth(1)).toHaveText(said(utcDate(2)));
    await expect(
      app
        .upcomingRow('To be deleted', user.displayName)
        .getByRole('cell')
        .nth(1)
    ).toHaveText(said(utcDate(20)));

    await disable
      .getByRole('button', {
        name: `Postpone the disable of ${user.displayName}`,
      })
      .click();
    const dialog = new PostponeDialog(page);
    await dialog.expectOpen(`Postpone the disable of ${user.displayName}`);
    await expect(dialog.date).toHaveValue(utcDate(2));
    await expect(dialog.hint).toHaveText('A date from today onwards');
    const later = utcDate(9);
    await dialog.date.fill(later);
    await dialog.postponeButton.click();
    await app.expectToast(
      `${user.displayName} will be disabled on ${said(later)}`
    );
    await expect
      .poll(() => directory.values(user.dn, 'twakeDisableDate'))
      .toEqual([stored(later)]);
    await expect(disable.getByRole('cell').nth(1)).toHaveText(said(later));

    await app
      .upcomingRow('To be deleted', user.displayName)
      .getByRole('button', {
        name: `Cancel the deletion of ${user.displayName}`,
      })
      .click();
    await app.expectToast(`${user.displayName} will no longer be deleted`);
    await expect
      .poll(() => directory.values(user.dn, 'twakeDeletionDate'))
      .toEqual([]);
    await expect(
      app.upcomingRow('To be deleted', user.displayName)
    ).toHaveCount(0);
    // the other date stays
    expect(await directory.values(user.dn, 'twakeDisableDate')).toEqual([
      stored(later),
    ]);
  });

  test('LIFE-04 without the organization in the list, no row action: the dates change on the card', async ({
    page,
    directory,
  }) => {
    const user = await directory.createUser({
      extra: {
        twakeDisableDate: stored(utcDate(2)),
        twakeDeletionDate: stored(utcDate(20)),
      },
    });
    const app = await new LoginPage(page).loginAs(ADMIN);
    test.skip(!(await serverSchedulesLifecycle(page)), SKIP);
    test.skip(await upcomingCarriesOrganization(page, LINK), LINKED);

    // Whether the caller writes the account is not known without reading it
    const disable = app.upcomingRow('To be disabled', user.displayName);
    await expect(disable.getByRole('cell').nth(1)).toHaveText(said(utcDate(2)));
    await expect(app.upcoming.getByRole('button')).toHaveCount(0);
    await expect(
      app.upcomingList('To be disabled').getByRole('columnheader')
    ).toHaveCount(2);

    await disable.getByRole('link', { name: user.displayName }).click();
    const card = app.entry();
    await card.expectName(user.displayName);
    await card.action('Edit').click();
    const form = app.form();
    const later = utcDate(9);
    await form.fill('Disable date', later);
    await form.control('Deletion date').fill('');
    await form.submit();
    await app.expectToast('Saved');
    await expect(card.scheduled).toHaveText([
      `Will be disabled on ${said(later)}`,
    ]);
    expect(await directory.values(user.dn, 'twakeDeletionDate')).toEqual([]);

    await app.open('');
    await expect(
      app
        .upcomingRow('To be disabled', user.displayName)
        .getByRole('cell')
        .nth(1)
    ).toHaveText(said(later));
    await expect(
      app.upcomingRow('To be deleted', user.displayName)
    ).toHaveCount(0);
  });

  test('LIFE-03 a local administrator’s Upcoming lists the accounts of their branches only', async ({
    page,
    directory,
    tenant,
    loginInNewContext,
  }) => {
    // Nothing is created in Engineering, whose lists SCOPE-02 reads whole: the tenant's
    // administrator stands for eric.dubois, whose Upcoming must not list either account.
    const ours = await directory.createUser({
      org: tenant.org,
      extra: { twakeDisableDate: stored(utcDate(3)) },
    });
    const theirs = await directory.createUser({
      extra: { twakeDeletionDate: stored(utcDate(4)) },
    });
    const app = await new LoginPage(page).loginAs(tenant.admin);
    test.skip(!(await serverSchedulesLifecycle(page)), SKIP);

    const row = app.upcomingRow('To be disabled', ours.displayName);
    await expect(row.getByRole('cell').nth(1)).toHaveText(said(utcDate(3)));
    // An action where the list says the account is theirs; none on a list without it
    await expect(
      row.getByRole('button', {
        name: `Postpone the disable of ${ours.displayName}`,
      })
    ).toHaveCount((await upcomingCarriesOrganization(page, LINK)) ? 1 : 0);
    await expect(app.upcoming.getByText(theirs.displayName)).toHaveCount(0);

    const eric = await loginInNewContext(ERIC);
    await expect(
      eric.upcoming.getByRole('heading', { name: 'Upcoming', level: 2 })
    ).toBeVisible();
    // read once the section has its answer: a list, or nothing scheduled
    await expect(
      eric.upcoming.locator('table, [data-upcoming-empty]').first()
    ).toBeVisible();
    for (const name of [ours.displayName, theirs.displayName])
      await expect(eric.upcoming.getByText(name)).toHaveCount(0);
  });
});
