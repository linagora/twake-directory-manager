import {
  ClaimDialog,
  ConfirmDialog,
  LoginPage,
  type ConsolePage,
} from '../pages';
import { serverAddressesHandOvers } from '../support/api';
import { ADMIN, ALICE, ERIC, ORG, SOPHIE } from '../support/accounts';
import {
  type Directory,
  type Organization,
  TRANSIT,
} from '../support/directory';
import { expect, test, type Tenant } from '../support/fixtures';

/** A second branch of its own, with two sub-organizations, as Engineering has */
async function otherTenant(
  directory: Directory
): Promise<Tenant & { backend: Organization; frontend: Organization }> {
  const org = await directory.createOrganization();
  const backend = await directory.createOrganization({
    parent: org.dn,
    name: 'Backend',
  });
  const frontend = await directory.createOrganization({
    parent: org.dn,
    name: 'Frontend',
  });
  const admin = await directory.createUser({ org, prefix: 'boss' });
  await directory.addValues(org.dn, 'twakeLocalAdminLink', [admin.dn]);
  return { org, admin, backend, frontend };
}

test.describe('TRANSIT hand over and claim', () => {
  test('TRANSIT-01 hand an account over to transit', async ({
    page,
    directory,
    tenant,
  }) => {
    const user = await directory.createUser({ org: tenant.org });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `users/${user.uid}`
    );
    const card = app.entry();

    const confirm = new ConfirmDialog(page);
    await card.perform('Hand over');
    await confirm.expectOpen(`Hand ${user.displayName} over?`);
    // Where the server keeps an address, the question says addressing it
    // keeps it for the addressee's administrators (#421).
    await expect(confirm.paragraphs).toHaveText([
      `${user.displayName} leaves ${tenant.org.path} for Transit.`,
      (await serverAddressesHandOvers(page))
        ? 'Every administrator will see this entry. Any of them may claim it, unless you address it to an organization below: then only its administrators may. You will no longer manage it.'
        : 'Every administrator will see this entry and may claim it; you will no longer manage it.',
    ]);
    await expect(confirm.cancelButton).toBeFocused();
    await expect(confirm.confirmButton).toHaveText('Hand over');
    await confirm.confirm();
    // the toast says where it came from, which the entry no longer does
    await app.expectToast(`${user.uid} (${tenant.org.path}) is in transit`);
    expect(await directory.values(user.dn, 'twakeDepartmentLink')).toEqual([
      ORG.transit,
    ]);

    // still listed, as every entry in transit is, but under Transit
    await app.openList('Users');
    await app.list().search(user.uid);
    await expect(app.list().cells(user.uid).nth(4)).toHaveText('Transit');

    // the banner counts what waits there
    await expect(app.transitLink).toHaveText(/^Transit \(\d+\+?\)$/);
    await app.transitLink.click();
    const transit = app.organizations().card;
    await expect(transit.heading).toHaveText('Transit');
    // every administrator hands over through it; none but the global one changes it
    await expect(transit.action('Edit')).toHaveCount(0);
    await expect(transit.action('Delete')).toHaveCount(0);
    await expect(transit.attachedRow('People', user.displayName)).toBeVisible();
    await expect(transit.attachedRow('People', 'Grace Kim')).toBeVisible();

    await transit
      .attachedRow('People', user.displayName)
      .getByRole('link')
      .click();
    await expect(card.transitTag).toHaveText('In transit');
    await expect(card.actions()).toHaveText(['Claim…']);
    await expect(card.changeState).toHaveCount(0);
  });

  test('TRANSIT-02 claim an entry into one of its own organizations', async ({
    page,
    directory,
  }) => {
    const other = await otherTenant(directory);
    const user = await directory.createUser({ org: TRANSIT });
    const app = await new LoginPage(page).loginAs(other.admin);

    await app.transitLink.click();
    const transit = app.organizations().card;
    await transit
      .attachedRow('People', user.displayName)
      .getByRole('link')
      .click();
    const card = app.entry();
    await expect(card.transitTag).toBeVisible();
    await card.action('Claim…').click();
    const claim = new ClaimDialog(page);
    // named as a colleague names them (#165)
    await expect(claim.title).toHaveText(`Claim ${user.displayName}`);
    await expect(claim.targets()).toHaveText([
      other.org.path,
      other.backend.path,
      other.frontend.path,
    ]);
    // the button names where the entry goes, by the organization's own name
    // (the select shows the path), and follows the select
    await expect(claim.confirmButton).toHaveText(
      `Claim into ${other.org.name}`
    );
    await claim.target.selectOption({ label: other.backend.path });
    await expect(claim.confirmButton).toHaveText(
      `Claim into ${other.backend.name}`
    );
    await claim.claimInto(other.frontend.path);

    await app.expectToast(
      `${user.displayName} moved to ${other.frontend.path}`
    );
    await expect(card.transitTag).toHaveCount(0);
    await expect(card.detail('Department path')).toHaveText(
      other.frontend.path
    );
    await expect(card.actions()).toContainText([
      'Edit',
      'Reset password',
      'More',
    ]);
    await expect(card.moreActions()).toContainText(['Delete']);
    await expect(card.changeState).toBeVisible();
    await app.openList('Users');
    await app.list().search(user.uid);
    await expect(app.list().cells(user.uid).nth(4)).toHaveText(
      other.frontend.path
    );
  });

  test('TRANSIT-03 admin has every action on an entry in transit', async ({
    page,
  }) => {
    const app = await new LoginPage(page).loginAs(ADMIN, 'users/grace');
    const card = app.entry();

    await expect(card.transitTag).toHaveText('In transit');
    await expect(card.actions()).toHaveText([
      'Claim…',
      'Edit',
      'Reset password',
      'Change state…',
      'More',
    ]);
    await expect(card.moreActions()).toHaveText(['Delete']);
    await expect(card.changeState).toBeVisible();

    await card.action('Claim…').click();
    const claim = new ClaimDialog(page);
    for (const path of [
      'organization',
      'Sales',
      'Engineering',
      'Human Resources',
      'Sales / France',
      'Sales / Germany',
      'Engineering / Backend',
      'Engineering / Frontend',
    ])
      await expect(
        claim.targets().filter({ hasText: new RegExp(`^${path}$`) })
      ).toHaveCount(1);
    await expect(claim.targets().filter({ hasText: /^Transit$/ })).toHaveCount(
      0
    );
    await claim.cancelButton.click();
    await expect(claim.dialog).toBeHidden();

    // who writes above the transit branch keeps Edit and Delete on it
    const transit = (await app.openOrganizations(ORG.transit)).card;
    await expect(transit.heading).toHaveText('Transit');
    await expect(transit.action('Edit')).toBeVisible();
    await expect(transit.action('Delete')).toHaveCount(1);
  });

  test('TRANSIT-04 hand over and claim a group', async ({
    page,
    directory,
    tenant,
    loginInNewContext,
  }) => {
    const other = await otherTenant(directory);
    const group = await directory.createGroup({
      org: tenant.org,
      members: [tenant.admin],
    });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `groups/${group.cn}`
    );

    await app.entry().perform('Hand over');
    await new ConfirmDialog(page).confirm();
    await app.expectToast(`${group.cn} (${tenant.org.path}) is in transit`);
    expect(await directory.values(group.dn, 'twakeDepartmentLink')).toEqual([
      ORG.transit,
    ]);

    const claimer = await loginInNewContext(other.admin, `groups/${group.cn}`);
    await claimer.entry().action('Claim…').click();
    await new ClaimDialog(claimer.page).claimInto(other.org.path);
    await claimer.expectToast(`${group.cn} moved to ${other.org.path}`);
    await claimer.openList('Groups');
    await claimer.list().search(group.cn);
    await expect(claimer.list().row(group.cn)).toBeVisible();

    await app.openList('Groups');
    await app.list().search(group.cn);
    await expect(app.list().emptyState).toHaveText(
      'No entry matches this search'
    );
  });

  test('TRANSIT-05 an account with no rights to claim into', async ({
    page,
    directory,
  }) => {
    const app = await new LoginPage(page).loginAs(ALICE);

    await expect(app.transitLink).toHaveCount(0);
    await app.open('users/grace');
    const claim = app.entry().action('Claim…');
    if ((await claim.count()) > 0) {
      await claim.click();
      await expect(new ClaimDialog(page).noTarget).toHaveText(
        'You write in no organization that could take it'
      );
    } else {
      await expect(app.nothingToManage).toBeVisible();
    }
    expect(
      await directory.values(
        'uid=grace,ou=users,dc=example,dc=com',
        'twakeDepartmentLink'
      )
    ).toEqual([ORG.transit]);
  });

  test('TRANSIT-06 the Overview tells what waits in transit, and claims it', async ({
    page,
    directory,
  }) => {
    const other = await otherTenant(directory);
    const user = await directory.createUser({ org: TRANSIT });
    const app = await new LoginPage(page).loginAs(other.admin);

    // first on the Overview, above what the administrator manages
    const waiting = app.transitWaiting;
    await expect(waiting.getByRole('heading', { level: 2 })).toHaveText(
      /^Waiting in transit \(\d+\+?\)$/
    );
    await expect(
      app.main.getByRole('heading', { level: 2 }).first()
    ).toHaveText(/^Waiting in transit/);
    await expect(waiting).toContainText(
      'Handed over between administrators: claim those that belong to you.'
    );
    for (const name of [user.displayName, 'Grace Kim'])
      await expect(
        waiting
          .locator('tbody tr')
          .filter({ hasText: name })
          .getByRole('button', { name: `Claim ${name}`, exact: true })
      ).toHaveText('Claim…');
    await expect(app.transitLink).toHaveText(/^Transit \(\d+\+?\)$/);

    // claimed from there, it opens the card, and the Overview, back, no
    // longer lists it, all without a reload
    await page.evaluate(() => {
      (window as unknown as { kept: boolean }).kept = true;
      // Only a count read again after the claim replaces it: the card
      // reads none of its own.
      const link = document.querySelector('[data-transit-link]');
      if (link) link.textContent = 'Transit (stale)';
    });
    await waiting
      .locator('tbody tr')
      .filter({ hasText: user.displayName })
      .getByRole('button', { name: `Claim ${user.displayName}`, exact: true })
      .click();
    const claim = new ClaimDialog(page);
    await expect(claim.title).toHaveText(`Claim ${user.displayName}`);
    await claim.claimInto(other.backend.path);
    await app.expectToast(`${user.displayName} moved to ${other.backend.path}`);
    // its card opens, its position and groups to put right (#165)
    await app.entry().expectName(user.displayName);
    // and the banner counts transit again: Grace still waits there
    await expect(app.transitLink).toHaveText(/^Transit \(\d+\+?\)$/);
    await page.goBack();
    const redrawn = app.transitWaiting;
    await expect(
      redrawn.locator('tbody tr').filter({ hasText: 'Grace Kim' })
    ).toBeVisible();
    await expect(
      redrawn.locator('tbody tr').filter({ hasText: user.displayName })
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)
    ).toBe(true);
    expect(await directory.values(user.dn, 'twakeDepartmentLink')).toEqual([
      other.backend.dn,
    ]);
  });

  test('TRANSIT-07 a hand-over takes the account out of the groups one writes', async ({
    page,
    directory,
    tenant,
  }) => {
    // Moved on, they still read the department's shared mailbox (#165)
    const user = await directory.createUser({ org: tenant.org });
    // a second member: the last one taken out would need the placeholder
    const leaving = await directory.createGroup({
      org: tenant.org,
      members: [user, tenant.admin],
      mailboxType: 'teamMailbox',
    });
    const staying = await directory.createGroup({
      org: tenant.org,
      members: [user],
    });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `users/${user.uid}`
    );
    await app.entry().perform('Hand over');
    const confirm = new ConfirmDialog(page);
    await confirm.expectOpen(`Hand ${user.displayName} over?`);
    await expect(confirm.choicesLegend).toHaveText(
      `Also remove ${user.displayName} from:`
    );
    await expect(confirm.choices).toHaveCount(2);
    await expect(
      confirm.dialog.getByRole('checkbox', {
        name: `${leaving.cn} · Shared mailbox`,
      })
    ).toBeVisible();
    for (const box of await confirm.choices.all())
      await expect(box).toBeChecked();
    // the second one stays
    await confirm.dialog
      .getByRole('checkbox', { name: new RegExp(`^${staying.cn}`) })
      .uncheck();
    await confirm.confirm();
    await app.expectToast(`${user.uid} (${tenant.org.path}) is in transit`);
    expect(await directory.values(leaving.dn, 'member')).not.toContain(user.dn);
    expect(await directory.values(staying.dn, 'member')).toContain(user.dn);
  });
});

/**
 * What the Overview lists in transit, and whether the banner counts each: Transit (N) counts
 * what is handed over to anyone, and what is handed over to the caller's organizations, whose
 * paths start with one of `mine` (#421). Read from one drawing, which counts both at once.
 */
async function waitingCounted(
  app: ConsolePage,
  mine: string[]
): Promise<{ names: string[]; counted: number; banner: string }> {
  const rows = app.transitWaiting.locator('tbody tr');
  await expect(rows.first()).toBeVisible();
  const read = await rows.evaluateAll(items =>
    items.map(row => ({
      name: row.querySelector('td')?.textContent?.trim() ?? '',
      to: row.querySelector('[data-transit-for]')?.getAttribute('title') ?? '',
    }))
  );
  const counted = read.filter(
    row =>
      row.to === 'Any administrator' ||
      mine.some(path => row.to === path || row.to.startsWith(`${path} / `))
  ).length;
  return {
    names: read.map(row => row.name),
    counted,
    banner: (await app.transitLink.textContent()) ?? '',
  };
}

test.describe('TRANSIT handed over to an organization, with a note (#421)', () => {
  const note = 'Moves to Engineering on 5 January; keep her in all-staff';

  test('TRANSIT-08 hand an account over to an organization, with a note', async ({
    page,
    directory,
    tenant,
  }) => {
    // admin finds Engineering in the tree; a local administrator's case is TRANSIT-10
    const user = await directory.createUser({ org: tenant.org });
    const app = await new LoginPage(page).loginAs(ADMIN, `users/${user.uid}`);
    test.skip(
      !(await serverAddressesHandOvers(page)),
      'the server keeps no address for a hand-over (ldap-rest before 2.10.0)'
    );
    const card = app.entry();
    await card.perform('Hand over');
    const confirm = new ConfirmDialog(page);
    await confirm.expectOpen(`Hand ${user.displayName} over?`);
    await expect(confirm.toChosen).toHaveText('Any administrator (Transit)');
    await expect(confirm.cancelButton).toBeFocused();
    await confirm.handOverTo('Engineering');
    await confirm.note.fill(note);
    await confirm.confirm();
    await app.expectToast(
      `${user.uid} (${tenant.org.path}) is in transit for Engineering`
    );
    expect(await directory.values(user.dn, 'twakeDepartmentLink')).toEqual([
      ORG.transit,
    ]);
    expect(await directory.values(user.dn, 'twakeTransitTarget')).toEqual([
      ORG.engineering,
    ]);
    expect(await directory.values(user.dn, 'twakeTransitNote')).toEqual([note]);
    // its card says whom it is for, and the note
    await expect(card.transitTag).toHaveText('In transit');
    await expect(card.transitFor).toHaveText('For Engineering');
    await expect(card.transitNote).toHaveText(note);
  });

  test('TRANSIT-10 a local administrator addresses a hand-over to an organization they do not read', async ({
    page,
    directory,
    tenant,
  }) => {
    // The tenant's administrator reads their own organization only: Engineering is found
    // through the addressee search the stack turns on (DM_AUTHZ_TRANSIT_TARGET_BASES,
    // linagora/ldap-rest#906)
    const user = await directory.createUser({ org: tenant.org });
    const app = await new LoginPage(page).loginAs(
      tenant.admin,
      `users/${user.uid}`
    );
    const card = app.entry();
    await card.perform('Hand over');
    const confirm = new ConfirmDialog(page);
    await confirm.expectOpen(`Hand ${user.displayName} over?`);
    const searched = page.waitForResponse(
      response =>
        response.url().includes('/api/v1/authz/transit-targets?q=') &&
        response.ok()
    );
    await confirm.handOverTo('Engineering');
    await searched;
    await confirm.confirm();
    await app.expectToast(
      `${user.uid} (${tenant.org.path}) is in transit for Engineering`
    );
    expect(await directory.values(user.dn, 'twakeDepartmentLink')).toEqual([
      ORG.transit,
    ]);
    expect(await directory.values(user.dn, 'twakeTransitTarget')).toEqual([
      ORG.engineering,
    ]);
    await expect(card.transitFor).toHaveText('For Engineering');
  });

  test('TRANSIT-09 Engineering counts it and claims it; Sales neither', async ({
    page,
    directory,
    tenant,
    loginInNewContext,
  }) => {
    // Handed over to Engineering, as TRANSIT-08 leaves it. Nobody claims it into Engineering,
    // whose lists SCOPE-02 reads whole: admin takes it into an organization of the test's own.
    const user = await directory.createUser({ org: TRANSIT });
    const eric = await new LoginPage(page).loginAs(ERIC);
    test.skip(
      !(await serverAddressesHandOvers(page)),
      'the server keeps no address for a hand-over (ldap-rest before 2.10.0)'
    );
    await directory.addValues(user.dn, 'twakeTransitTarget', [ORG.engineering]);
    await directory.addValues(user.dn, 'twakeTransitNote', [note]);
    await eric.reload();

    // eric.dubois: on the Overview, for Engineering with the note, first, and counted
    const row = eric.transitWaiting
      .locator('tbody tr')
      .filter({ hasText: user.displayName });
    await expect(row.locator('[data-transit-for]')).toHaveText(
      `Engineering${note}`
    );
    await expect(
      eric.transitWaiting.getByRole('columnheader', { name: 'For' }).first()
    ).toBeAttached();
    const forEric = await waitingCounted(eric, ['Engineering']);
    expect(forEric.banner).toBe(`Transit (${forEric.counted})`);
    // what is for Engineering comes before what is for anyone
    expect(forEric.names.indexOf(user.displayName)).toBeLessThan(
      forEric.names.indexOf('Grace Kim')
    );
    // its card: for Engineering, the note, and Claim… choosing Engineering first
    await eric.open(`users/${user.uid}`);
    const card = eric.entry();
    await expect(card.transitFor).toHaveText('For Engineering');
    await expect(card.transitNote).toHaveText(note);
    await card.action('Claim…').click();
    const claim = new ClaimDialog(page);
    await expect(claim.target).toHaveValue(ORG.engineering);
    await expect(claim.confirmButton).toHaveText('Claim into Engineering');
    await claim.cancelButton.click();
    await expect(claim.dialog).toBeHidden();

    // sophie.martin: listed, not counted, not hers to claim
    const sophie = await loginInNewContext(SOPHIE);
    const forSophie = await waitingCounted(sophie, ['Sales']);
    expect(forSophie.names).toContain(user.displayName);
    expect(forSophie.banner).toBe(
      forSophie.counted ? `Transit (${forSophie.counted})` : 'Transit'
    );
    await expect(
      sophie.transitWaiting
        .locator('tbody tr')
        .filter({ hasText: user.displayName })
        .getByRole('button', { name: `Claim ${user.displayName}` })
    ).toHaveCount(0);
    await sophie.open(`users/${user.uid}`);
    await expect(sophie.entry().transitFor).toHaveText('For Engineering');
    await expect(sophie.entry().action('Claim…')).toHaveCount(0);

    // claimed, by admin who writes above Engineering: the address and the note go
    const admin = await loginInNewContext(ADMIN, `users/${user.uid}`);
    await admin.entry().action('Claim…').click();
    await new ClaimDialog(admin.page).claimInto(tenant.org.path);
    await admin.expectToast(`${user.displayName} moved to ${tenant.org.path}`);
    expect(await directory.values(user.dn, 'twakeDepartmentLink')).toEqual([
      tenant.org.dn,
    ]);
    expect(await directory.values(user.dn, 'twakeTransitTarget')).toEqual([]);
    expect(await directory.values(user.dn, 'twakeTransitNote')).toEqual([]);
    await expect(admin.entry().transitFor).toHaveCount(0);
  });
});
