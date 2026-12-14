/**
 * Rename… on an account's or a group's card, and Move… on an organization's,
 * mounted (src/actions/rename.ts, #410).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import type nock from 'nock';

import type { Entry, Scope } from '../../src/types';
import { click, gate, panelOf, press, type, until } from '../support/act';
import {
  mountConsole,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const france = `ou=France,${sales}`;
const engineering = `ou=Engineering,${top}`;
const transit = `ou=Transit,${top}`;
const arrivals = `ou=Arrivals,${transit}`;
const org = `ou=feat-4-org,${sales}`;
const team = `ou=Team,${org}`;
const movedOrg = `ou=feat-4-org,${engineering}`;

/** The account renamed, attached to Sales. */
const account: Entry = {
  dn: 'uid=feat-4-user,ou=users,dc=example,dc=com',
  uid: 'feat-4-user',
  cn: 'Feat User',
  givenName: 'Feat',
  sn: 'User',
  displayName: 'Feat User',
  mail: 'feat-4-user@example.com',
  twakeDepartmentLink: sales,
  twakeDepartmentPath: 'Sales',
};

/** The group renamed, attached to Sales. */
const group: Entry = {
  dn: 'cn=feat-4-group,ou=groups,dc=example,dc=com',
  cn: 'feat-4-group',
  member: [],
  twakeDepartmentLink: sales,
  twakeDepartmentPath: 'Sales',
};

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** What the panel says under its field, or nothing. */
const error = (body: HTMLElement): string => {
  const element = body.querySelector<HTMLElement>('[data-error]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** The groups an account belongs to, searched: none. */
const noGroups = (server: nock.Scope): void => {
  server.get(/\/api\/v1\/ldap\/groups\?/).reply(200, {});
};

/** An account's card, Rename… pressed, the panel open. */
const renaming = async (
  options: Partial<MountOptions> = {}
): Promise<Mounted & ReturnType<typeof panelOf>> => {
  const mounted = await mountConsole({
    hash: 'users/feat-4-user',
    account,
    answers: noGroups,
    ...options,
  });
  const parts = panelOf(mounted.root);
  click(mounted.root, '[data-main] [data-rename]');
  await until(() => !parts.panel.hidden);
  return { ...mounted, ...parts };
};

/** The field of the new identifier. */
const field = (body: HTMLElement): HTMLInputElement => {
  const input = body.querySelector<HTMLInputElement>('#dc-rename-id');
  if (!input) throw new Error('no field');
  return input;
};

describe('actions/rename', () => {
  describe('an account', () => {
    it('should rename it, say so and open its card at its new address', async () => {
      const { root, body, title, panel, server } = await renaming();
      let sent: unknown;
      server
        .post('/api/v1/ldap/users/feat-4-user/rename', answer => {
          sent = answer;
          return true;
        })
        .reply(200, {
          success: true,
          dn: 'uid=feat-4-renamed,ou=users,dc=example,dc=com',
          referencesUpdated: 2,
        });
      expect(title.textContent).to.equal('Rename Feat User');
      expect(
        body.querySelector('label[for="dc-rename-id"]')?.textContent
      ).to.equal('New identifier');
      expect(field(body).value).to.equal('feat-4-user');
      expect(body.querySelector('#dc-rename-today')?.textContent).to.equal(
        'Today: feat-4-user'
      );
      expect(body.textContent).to.include(
        'Feat User will sign in with the new identifier. Groups, delegations and department stay as they are.'
      );
      type(field(body), 'feat-4-renamed');
      click(body, 'button[type="submit"]');
      await until(() => toast(root) !== '');
      expect(sent).to.deep.equal({ newId: 'feat-4-renamed' });
      expect(toast(root)).to.equal('feat-4-user is now feat-4-renamed');
      expect(panel.hidden).to.be.true;
      await until(() => window.location.hash === '#/users/feat-4-renamed');
      // The keyboard goes on from the new card's More actions.
      await until(
        () =>
          document.activeElement ===
          root.querySelector('[data-main] [data-more]')
      );
    });

    it('should keep the panel open while the server renames', async () => {
      const { root, body, panel, server } = await renaming();
      const answer = gate();
      server.post('/api/v1/ldap/users/feat-4-user/rename').reply(async () => {
        await answer.opened;
        return [200, { success: true }];
      });
      type(field(body), 'feat-4-renamed');
      click(body, 'button[type="submit"]');
      const cancel = body.querySelector<HTMLButtonElement>('[data-cancel]');
      expect(cancel?.disabled).to.be.true;
      // Neither Escape nor Cancel leaves the answer to a panel gone.
      press('Escape');
      cancel?.click();
      expect(panel.hidden).to.be.false;
      answer.open();
      await until(() => panel.hidden);
      expect(toast(root)).to.equal('feat-4-user is now feat-4-renamed');
    });

    it('should say a taken identifier under the field, and keep the panel', async () => {
      const { root, body, panel, server } = await renaming();
      server
        .post('/api/v1/ldap/users/feat-4-user/rename')
        .reply(409, { error: 'user "alice" already exists' });
      type(field(body), 'alice');
      click(body, 'button[type="submit"]');
      await until(() => error(body) !== '');
      expect(error(body)).to.equal('alice is already taken');
      expect(body.querySelector('[data-error]')?.getAttribute('role')).to.equal(
        'alert'
      );
      expect(field(body).getAttribute('aria-invalid')).to.equal('true');
      expect(field(body).getAttribute('aria-describedby')).to.include(
        'dc-rename-error'
      );
      expect(panel.hidden).to.be.false;
      expect(toast(root)).to.equal('');
      expect(window.location.hash).to.equal('#/users/feat-4-user');
      // The field can be corrected and sent again.
      expect(
        body.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled
      ).to.be.false;
    });

    it('should follow the rename to the card when another panel replaced its own', async () => {
      const { root, app, body, title, panel, server } = await renaming();
      const answer = gate();
      server.post('/api/v1/ldap/users/feat-4-user/rename').reply(async () => {
        await answer.opened;
        return [200, { success: true }];
      });
      type(field(body), 'feat-4-renamed');
      click(body, 'button[type="submit"]');
      // A panel opened over it, as the console may (a late password, say).
      (
        app as unknown as {
          panel: { open(title: string, build: () => void): void };
        }
      ).panel.open('Another panel', () => undefined);
      expect(title.textContent).to.equal('Another panel');
      expect(panel.hidden).to.be.false;
      answer.open();
      await until(() => toast(root) !== '');
      expect(toast(root)).to.equal('feat-4-user is now feat-4-renamed');
      await until(() => window.location.hash === '#/users/feat-4-renamed');
    });

    it('should say another conflict in the server’s words, not as a taken identifier', async () => {
      const { body, panel, server } = await renaming();
      server.post('/api/v1/ldap/users/feat-4-user/rename').reply(409, {
        error: 'feat-4-renamed is the configured placeholder member',
      });
      type(field(body), 'feat-4-renamed');
      click(body, 'button[type="submit"]');
      await until(() => error(body) !== '');
      expect(error(body)).to.include('configured placeholder member');
      expect(error(body)).to.not.include('already taken');
      expect(panel.hidden).to.be.false;
    });

    it('should hold the identifier to the creation rule before asking the server', async () => {
      const { body, panel, server } = await renaming();
      let asked = false;
      server.post(/\/rename$/).reply(() => {
        asked = true;
        return [200, { success: true }];
      });
      click(body, 'button[type="submit"]');
      expect(error(body)).to.equal(
        'Type a new value: this one is the current one.'
      );
      // The directory finds it whatever its case: no new value either.
      type(field(body), 'FEAT-4-User');
      click(body, 'button[type="submit"]');
      expect(error(body)).to.equal(
        'Type a new value: this one is the current one.'
      );
      type(field(body), 'feat 4 user!');
      click(body, 'button[type="submit"]');
      expect(error(body)).to.include('feat 4 user!');
      type(field(body), '  ');
      click(body, 'button[type="submit"]');
      expect(error(body)).to.equal('Required');
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(asked).to.be.false;
      expect(panel.hidden).to.be.false;
    });

    it('should offer Rename… to whoever may edit the account only', async () => {
      // Sophie administers Sales, not Engineering.
      const elsewhere = await mountConsole({
        hash: 'users/feat-4-user',
        scope: 'sophie.martin',
        account: { ...account, twakeDepartmentLink: engineering },
        answers: noGroups,
      });
      expect(
        elsewhere.root.querySelector('[data-main] [data-rename]')
      ).to.equal(null);
      elsewhere.unmount();
      const hers = await mountConsole({
        hash: 'users/feat-4-user',
        scope: 'sophie.martin',
        account,
        answers: noGroups,
      });
      const item = hers.root.querySelector('[data-main] [data-rename]');
      expect(item?.textContent).to.equal('Rename…');
      expect(item?.closest('[data-more-menu]')).to.not.equal(null);
      hers.unmount();
      // Nor one's own account, which the session names by its DN.
      const own = await mountConsole({
        hash: 'users/sophie.martin',
        scope: 'sophie.martin',
        account: {
          ...account,
          dn: 'uid=sophie.martin,ou=users,dc=example,dc=com',
          uid: 'sophie.martin',
        },
        answers: noGroups,
      });
      expect(own.root.querySelector('[data-main] [data-more]')).to.not.equal(
        null
      );
      expect(own.root.querySelector('[data-main] [data-rename]')).to.equal(
        null
      );
    });

    it('should leave a page reached meanwhile where it is', async () => {
      const { body, panel, server } = await renaming();
      server
        .post('/api/v1/ldap/users/feat-4-user/rename')
        .reply(207, { success: false, referencesFailed: [] });
      type(field(body), 'feat-4-renamed');
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-unfinished]'));
      // Leaving the card closes the panel; the page reached stays.
      window.location.hash = '#/groups';
      await until(() => panel.hidden);
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(window.location.hash).to.equal('#/groups');
    });
  });

  describe('a group', () => {
    it('should name the rule, and finish with Retry what the server left behind', async () => {
      const mounted = await mountConsole({
        hash: 'groups/feat-4-group',
        answers: server => {
          server.get('/api/v1/ldap/groups/feat-4-group').reply(200, group);
          server.get('/api/v1/ldap/groups/feat-4-list').reply(200, {
            ...group,
            dn: 'cn=feat-4-list,ou=groups,dc=example,dc=com',
            cn: 'feat-4-list',
          });
        },
      });
      const { root, server } = mounted;
      const { body, title, panel } = panelOf(root);
      const answers = [
        [
          207,
          {
            success: false,
            dn: 'cn=feat-4-list,ou=groups,dc=example,dc=com',
            referencesUpdated: 1,
            referencesFailed: [{ attribute: 'member', count: 1 }],
          },
        ],
        [
          200,
          {
            success: true,
            dn: 'cn=feat-4-list,ou=groups,dc=example,dc=com',
            referencesUpdated: 1,
          },
        ],
      ] as const;
      const sent: unknown[] = [];
      server
        .post('/api/v1/ldap/groups/feat-4-group/rename', answer => {
          sent.push(answer);
          return true;
        })
        .reply(() => {
          const [status, answer] = answers[Math.min(sent.length, 2) - 1];
          return [status, answer];
        });
      click(root, '[data-main] [data-rename]');
      await until(() => !panel.hidden);
      expect(title.textContent).to.equal('Rename feat-4-group');
      expect(
        body.querySelector('label[for="dc-rename-id"]')?.textContent
      ).to.equal('New name');
      // The group-name rule the creation form shows.
      expect(body.querySelector('#dc-rename-rule')?.textContent).to.include(
        'Must match an email local part'
      );
      expect(body.textContent).to.include(
        'Its members and owners stay as they are; the groups and delegations naming it follow the new name.'
      );
      type(field(body), 'feat-4-list');
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-unfinished]'));
      expect(body.querySelector('[data-unfinished]')?.textContent).to.equal(
        'feat-4-group is now feat-4-list, but some groups, owners or delegations still name feat-4-group. Retry to finish updating them.'
      );
      // Retry, which has the focus, is described by what is left.
      const retry = body.querySelector('[data-retry]');
      expect(document.activeElement).to.equal(retry);
      expect(retry?.getAttribute('aria-describedby')).to.equal(
        body.querySelector('[data-unfinished]')?.id
      );
      // Still on its old card until the panel closes.
      expect(window.location.hash).to.equal('#/groups/feat-4-group');
      click(body, '[data-retry]');
      await until(() => panel.hidden);
      // The same request, sent again.
      expect(sent).to.deep.equal([
        { newId: 'feat-4-list' },
        { newId: 'feat-4-list' },
      ]);
      expect(toast(root)).to.equal('feat-4-group is now feat-4-list');
      await until(() => window.location.hash === '#/groups/feat-4-list');
    });

    it('should open the card at the new name when a partial rename is closed', async () => {
      const { root, server } = await mountConsole({
        hash: 'groups/feat-4-group',
        answers: s => {
          s.get('/api/v1/ldap/groups/feat-4-group').reply(200, group);
          s.get('/api/v1/ldap/groups/feat-4-list').reply(200, group);
        },
      });
      const { body, panel } = panelOf(root);
      server
        .post('/api/v1/ldap/groups/feat-4-group/rename')
        .reply(207, { success: false, referencesFailed: [] });
      click(root, '[data-main] [data-rename]');
      await until(() => !panel.hidden);
      type(field(body), 'feat-4-list');
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-unfinished]'));
      click(body, '[data-cancel]');
      expect(panel.hidden).to.be.true;
      await until(() => window.location.hash === '#/groups/feat-4-list');
    });
  });

  describe('an organization', () => {
    /** An organization, as the tree and the walk read it. */
    const node = (dn: string, path: string): Entry => ({
      dn,
      ou: path.split(' / ').pop(),
      twakeDepartmentPath: path,
    });
    const subnodes =
      (dn: string) =>
      (uri: string): boolean =>
        decodeURIComponent(uri) ===
        `/api/v1/ldap/organizations/${dn}/subnodes?objectClass=organizationalUnit`;
    const exactly =
      (dn: string) =>
      (uri: string): boolean =>
        decodeURIComponent(uri) === `/api/v1/ldap/organizations/${dn}`;

    /**
     * The organizations page on an organization, the tree as the QA stack
     * holds it with feat-4-org under Sales, which moves under Engineering
     * once `state.moved` is set.
     */
    const page = async (
      dn: string,
      options: Partial<MountOptions> = {}
    ): Promise<Mounted & { state: { moved: boolean } }> => {
      const state = { moved: false };
      const mounted = await mountConsole({
        hash: `organizations/${encodeURIComponent(dn)}`,
        ...options,
        answers: server => {
          // A test's own answers first: `nock` answers with the first match.
          options.answers?.(server);
          server
            .get('/api/v1/ldap/organizations/top')
            .reply(200, { dn: top, ou: 'organization' });
          server
            .get(subnodes(top))
            .reply(200, [
              node(sales, 'Sales'),
              node(engineering, 'Engineering'),
              node(transit, 'Transit'),
            ]);
          server
            .get(subnodes(sales))
            .reply(() => [
              200,
              [
                ...(state.moved ? [] : [node(org, 'Sales / feat-4-org')]),
                node(france, 'Sales / France'),
              ],
            ]);
          server
            .get(subnodes(engineering))
            .reply(() => [
              200,
              state.moved ? [node(movedOrg, 'Engineering / feat-4-org')] : [],
            ]);
          server
            .get(subnodes(transit))
            .reply(200, [node(arrivals, 'Transit / Arrivals')]);
          server
            .get(subnodes(org))
            .reply(200, [node(team, 'Sales / feat-4-org / Team')]);
          server
            .get(subnodes(movedOrg))
            .reply(200, [node(`ou=Team,${movedOrg}`, 'Team')]);
          server.get(exactly(org)).reply(200, node(org, 'Sales / feat-4-org'));
          server
            .get(exactly(movedOrg))
            .reply(200, node(movedOrg, 'Engineering / feat-4-org'));
          server.get(exactly(sales)).reply(200, node(sales, 'Sales'));
          server.get(exactly(top)).reply(200, { dn: top, ou: 'organization' });
        },
      });
      await until(
        () =>
          !!mounted.root.querySelector(
            '[data-org-detail] h1, [data-org-detail] h2'
          )
      );
      return { ...mounted, state };
    };

    /** The organizations the select offers, its first choice left out. */
    const offered = (body: HTMLElement): string[] =>
      Array.from(
        body.querySelectorAll<HTMLOptionElement>('#dc-org-move-target option')
      )
        .filter(option => option.value)
        .map(option => option.textContent ?? '');

    /** Choose an organization in the select. */
    const choose = (body: HTMLElement, dn: string): void => {
      const select = body.querySelector<HTMLSelectElement>(
        '#dc-org-move-target'
      );
      if (!select) throw new Error('no select');
      select.value = dn;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };

    /** The node the tree draws as selected. */
    const selected = (root: HTMLElement): string | undefined =>
      root.querySelector<HTMLElement>(
        '[data-tree] .dc-selected > .dc-tree-row [data-select]'
      )?.dataset.select;

    /** Move… pressed, the panel open on its organizations. */
    const moving = async (
      mounted: Mounted
    ): Promise<ReturnType<typeof panelOf>> => {
      const parts = panelOf(mounted.root);
      click(mounted.root, '[data-org-detail] [data-move-organization]');
      await until(() => !parts.panel.hidden);
      return parts;
    };

    it('should move it under the organization chosen, and select it where it now stands', async () => {
      const mounted = await page(org);
      const { root, server, calls, state } = mounted;
      let sent: unknown;
      server
        .post(
          uri =>
            decodeURIComponent(uri) ===
            `/api/v1/ldap/organizations/${org}/move`,
          answer => {
            sent = answer;
            return true;
          }
        )
        .reply(() => {
          state.moved = true;
          return [
            200,
            { success: true, newDn: movedOrg, referencesUpdated: 4 },
          ];
        });
      const { body, title, panel } = await moving(mounted);
      expect(title.textContent).to.equal('Move Sales / feat-4-org');
      expect(
        body.querySelector('label[for="dc-org-move-target"]')?.textContent
      ).to.equal('Under the organization');
      // Neither itself, what lies under it, Sales where it is, nor Transit
      // and what it holds.
      expect(offered(body)).to.deep.equal([
        'organization',
        'Engineering',
        'Sales / France',
      ]);
      expect(body.textContent).to.include(
        'Its people, groups and sub-organizations move with it, and their Department path follows.'
      );
      const submit = body.querySelector<HTMLButtonElement>(
        'button[type="submit"]'
      );
      // Nothing chosen for the reader.
      expect(submit?.disabled).to.be.true;
      choose(body, engineering);
      expect(submit?.disabled).to.be.false;
      const listed = calls.filter(call =>
        call.startsWith('organizationChildren(')
      ).length;
      click(body, 'button[type="submit"]');
      await until(() => panel.hidden);
      expect(sent).to.deep.equal({ targetOrgDn: engineering });
      expect(toast(root)).to.equal(
        'Sales / feat-4-org moved under Engineering'
      );
      await until(
        () =>
          window.location.hash ===
          `#/organizations/${encodeURIComponent(movedOrg)}`
      );
      await until(() => selected(root) === movedOrg);
      await until(
        () =>
          document.activeElement ===
          root.querySelector('[data-org-detail] [data-more]')
      );
      // Both branches read again.
      const after = calls
        .filter(call => call.startsWith('organizationChildren('))
        .slice(listed);
      expect(after).to.include(`organizationChildren(${sales})`);
      expect(after).to.include(`organizationChildren(${engineering})`);
    });

    it('should offer a local administrator only the sub-organizations of hers', async () => {
      const mounted = await page(org, { scope: 'sophie.martin' });
      const { body } = await moving(mounted);
      expect(offered(body)).to.deep.equal(['Sales / France']);
    });

    it('should offer no Move on the organization a local administrator is appointed on, nor on the root', async () => {
      const hers = await page(sales, { scope: 'sophie.martin' });
      expect(
        hers.root.querySelector('[data-org-detail] [data-move-organization]')
      ).to.equal(null);
      hers.unmount();
      const root = await page(top);
      expect(
        root.root.querySelector('[data-org-detail] [data-move-organization]')
      ).to.equal(null);
      root.unmount();
      const admin = await page(sales);
      expect(
        admin.root.querySelector('[data-org-detail] [data-move-organization]')
          ?.textContent
      ).to.equal('Move…');
    });

    it('should keep the panel open while the server moves', async () => {
      const mounted = await page(org);
      const answer = gate();
      mounted.server.post(/\/move$/).reply(async () => {
        await answer.opened;
        mounted.state.moved = true;
        return [200, { success: true, newDn: movedOrg }];
      });
      const { body, panel } = await moving(mounted);
      choose(body, engineering);
      click(body, 'button[type="submit"]');
      const cancel = body.querySelector<HTMLButtonElement>('[data-cancel]');
      expect(cancel?.disabled).to.be.true;
      press('Escape');
      cancel?.click();
      expect(panel.hidden).to.be.false;
      answer.open();
      await until(() => panel.hidden);
      await until(() => selected(mounted.root) === movedOrg);
    });

    it('should open one panel however many times Move… is pressed', async () => {
      const mounted = await page(org);
      const { root, calls } = mounted;
      const walks = (): number =>
        calls.filter(call => call.startsWith('organizationWalk(')).length;
      const before = walks();
      const { panel } = panelOf(root);
      click(root, '[data-org-detail] [data-move-organization]');
      click(root, '[data-org-detail] [data-move-organization]');
      await until(() => !panel.hidden);
      expect(walks() - before).to.equal(1);
    });

    it('should open no panel once the page is left while it reads', async () => {
      const mounted = await page(org);
      const { panel } = panelOf(mounted.root);
      click(mounted.root, '[data-org-detail] [data-move-organization]');
      window.location.hash = '#/users';
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(panel.hidden).to.be.true;
    });

    it('should hold Enter in the search back until an organization is chosen, in a tree too wide to list', async () => {
      const wide = Array.from({ length: 60 }, (_, index) =>
        node(`ou=unit-${index},${top}`, `unit-${index}`)
      );
      const mounted = await page(org, {
        answers: server => {
          server.get(subnodes(top)).reply(200, [node(sales, 'Sales'), ...wide]);
          const path = `/api/v1/ldap/organizations/${top}/search?q=uni`;
          // Found, besides the one to choose: where it is, and itself.
          server
            .get(uri => decodeURIComponent(uri) === path)
            .reply(200, [
              node(sales, 'Sales'),
              node(org, 'feat-4-org'),
              wide[7],
            ]);
        },
      });
      let asked = false;
      mounted.server.post(/\/move$/).reply(() => {
        asked = true;
        mounted.state.moved = true;
        return [200, { success: true, newDn: movedOrg }];
      });
      const { body, panel } = await moving(mounted);
      const input = body.querySelector<HTMLInputElement>('[role="combobox"]');
      const results = body.querySelector<HTMLElement>('[role="listbox"]');
      const submit = body.querySelector<HTMLButtonElement>(
        'button[type="submit"]'
      );
      // Nothing chosen: Enter in the empty search sends nothing.
      input?.focus();
      expect(press('Enter')).to.be.true;
      type(input, 'uni');
      await until(
        () => !!results?.querySelector('[role="option"]')?.textContent
      );
      expect(
        Array.from(results?.querySelectorAll('[role="option"]') ?? []).map(
          option => option.textContent
        )
      ).to.deep.equal(['unit-7']);
      // Enter picks the suggestion, and sends nothing yet.
      expect(press('Enter')).to.be.true;
      expect(submit?.disabled).to.be.false;
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(asked).to.be.false;
      // Enter on the × of the one chosen is left to the button.
      body.querySelector<HTMLElement>('[data-remove]')?.focus();
      expect(press('Enter')).to.be.false;
      // On Move, Enter is the button's.
      submit?.focus();
      expect(press('Enter')).to.be.false;
      // Back in the search, emptied by the pick: the form is complete, and
      // Enter is left to the browser, which sends it (the DOM of the tests
      // does not, so the form is sent as the browser would).
      input?.focus();
      expect(input?.value).to.equal('');
      expect(press('Enter')).to.be.false;
      body.querySelector('form')?.requestSubmit();
      await until(() => panel.hidden);
      expect(asked).to.be.true;
      // Its card, where it went, done with before the next test.
      await until(
        () =>
          document.activeElement ===
          mounted.root.querySelector('[data-org-detail] [data-more]')
      );
      expect(window.location.hash).to.equal(
        `#/organizations/${encodeURIComponent(movedOrg)}`
      );
    });

    it('should offer no organization above the top of the tree', async () => {
      const recorded = JSON.parse(
        readFileSync(join(__dirname, '../fixtures/scopes/admin.json'), 'utf8')
      ) as Scope;
      const base = 'dc=example,dc=com';
      const mounted = await page(org, {
        // A root administrator whose branch holds the tree's top.
        scope: {
          ...recorded,
          branches: recorded.branches.map(branch => ({ ...branch, dn: base })),
        },
        answers: server => {
          server.get(subnodes(base)).reply(200, [node(top, 'organization')]);
        },
      });
      const { body } = await moving(mounted);
      expect(offered(body)).to.deep.equal([
        'organization',
        'Engineering',
        'Sales / France',
      ]);
    });

    it('should say in the panel a server that cannot move, and stay', async () => {
      const mounted = await page(org);
      mounted.server.post(/\/move$/).reply(503, {
        error:
          'Organizations cannot be moved: core/ldap/departmentSync is not loaded',
      });
      const { body, panel } = await moving(mounted);
      choose(body, engineering);
      click(body, 'button[type="submit"]');
      await until(() => error(body) !== '');
      expect(error(body)).to.equal(
        'The server cannot move organizations: it does not load core/ldap/departmentSync, which updates the entries under them.'
      );
      expect(panel.hidden).to.be.false;
      expect(
        body.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled
      ).to.be.false;
    });

    it('should say another unavailable server as a failure, not as a missing plugin', async () => {
      const mounted = await page(org);
      mounted.server
        .post(/\/move$/)
        .reply(503, { error: 'The directory does not answer' });
      const { body } = await moving(mounted);
      choose(body, engineering);
      click(body, 'button[type="submit"]');
      await until(() => error(body) !== '');
      expect(error(body)).to.include('The directory does not answer');
      expect(error(body)).to.not.include('departmentSync');
    });

    /** The sentence of a move left unanswered, on feat-4-org. */
    const noAnswer =
      'The server did not answer in time: the move of Sales / feat-4-org may still be running. Reload the page in a minute to see where it stands, and move it again only if it did not.';

    for (const status of [504, 502])
      it(`should say a move left unanswered (${status}) as perhaps running, hold Move back, and read the tree and the card again`, async () => {
        // The server moved it, but its answer never came back.
        let gone = false;
        const mounted = await page(org, {
          answers: server => {
            server
              .get(exactly(org))
              .reply(() =>
                gone
                  ? [404, { error: 'Not found' }]
                  : [200, node(org, 'Sales / feat-4-org')]
              );
          },
        });
        const { root, server, calls, state } = mounted;
        let tries = 0;
        server.post(/\/move$/).reply(() => {
          tries++;
          gone = state.moved = true;
          return [status, '<html><body>Gateway Time-out</body></html>'];
        });
        const { body, panel } = await moving(mounted);
        choose(body, engineering);
        const listed = calls.filter(call =>
          call.startsWith('organizationChildren(')
        ).length;
        click(body, 'button[type="submit"]');
        await until(() => !!body.querySelector('[data-no-answer]'));
        expect(body.querySelector('[data-no-answer]')?.textContent).to.equal(
          noAnswer
        );
        // Close alone, described by the sentence, with the focus, and no
        // longer held: no Move to send it again.
        expect(body.querySelector('button[type="submit"]')).to.be.null;
        const close = body.querySelector<HTMLButtonElement>('[data-cancel]');
        expect(close?.disabled).to.equal(false);
        expect(close?.getAttribute('aria-describedby')).to.equal(
          'dc-no-answer'
        );
        expect(document.activeElement).to.equal(close);
        await until(() => {
          const after = calls
            .filter(call => call.startsWith('organizationChildren('))
            .slice(listed);
          return (
            after.includes(`organizationChildren(${sales})`) &&
            after.includes(`organizationChildren(${engineering})`)
          );
        });
        expect(
          root.querySelector('[data-org-detail] [data-move-organization]')
        ).to.not.equal(null);
        click(body, '[data-cancel]');
        await until(() => panel.hidden);
        // The card, read again, says the organization gone: no Move… on it.
        await until(
          () =>
            root.querySelector('[data-org-detail]')?.textContent ===
            'This entry no longer exists'
        );
        expect(
          root.querySelector('[data-org-detail] [data-move-organization]')
        ).to.equal(null);
        expect(tries).to.equal(1);
        expect(toast(root)).to.equal('');
      });

    it('should say a move left unanswered as a toast once another panel replaced its own', async () => {
      const mounted = await page(org);
      const { root, app, server } = mounted;
      const answer = gate();
      server.post(/\/move$/).reply(async () => {
        await answer.opened;
        return [504, '<html><body>Gateway Time-out</body></html>'];
      });
      const { body, title, panel } = await moving(mounted);
      choose(body, engineering);
      click(body, 'button[type="submit"]');
      // A panel opened over it, as the console may.
      (
        app as unknown as {
          panel: { open(title: string, build: () => void): void };
        }
      ).panel.open('Another panel', () => undefined);
      answer.open();
      await until(() => toast(root) !== '');
      expect(toast(root)).to.equal(noAnswer);
      // The panel reached meanwhile stays, and so does the page.
      expect(title.textContent).to.equal('Another panel');
      expect(panel.hidden).to.be.false;
      expect(window.location.hash).to.equal(
        `#/organizations/${encodeURIComponent(org)}`
      );
    });

    it('should leave a page reached meanwhile where it is', async () => {
      const mounted = await page(org);
      mounted.server.post(/\/move$/).reply(() => {
        mounted.state.moved = true;
        return [207, { success: false, newDn: movedOrg, referencesFailed: [] }];
      });
      const { body, panel } = await moving(mounted);
      choose(body, engineering);
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-unfinished]'));
      window.location.hash = '#/users';
      await until(() => panel.hidden);
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(window.location.hash).to.equal('#/users');
    });

    it('should say what a move left behind, and finish it with Retry', async () => {
      const mounted = await page(org);
      const { root, server, state } = mounted;
      let tries = 0;
      server.post(/\/move$/).reply(() => {
        tries++;
        state.moved = true;
        return tries === 1
          ? [
              207,
              {
                success: false,
                newDn: movedOrg,
                referencesUpdated: 2,
                referencesFailed: [{ attribute: '*', count: 1 }],
              },
            ]
          : [200, { success: true, newDn: movedOrg, referencesUpdated: 1 }];
      });
      const { body, panel } = await moving(mounted);
      choose(body, engineering);
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-unfinished]'));
      expect(body.querySelector('[data-unfinished]')?.textContent).to.equal(
        'Sales / feat-4-org is moved under Engineering, but some entries under it still show the former path. Retry to finish updating them.'
      );
      click(body, '[data-retry]');
      await until(() => panel.hidden);
      expect(tries).to.equal(2);
      expect(toast(root)).to.equal(
        'Sales / feat-4-org moved under Engineering'
      );
      await until(() => selected(root) === movedOrg);
    });
  });
});
