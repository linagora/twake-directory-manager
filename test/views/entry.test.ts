/**
 * An entry's card, mounted: its details and its title, its relations, what
 * it offers by the rights the scope gives, a late answer drawn over no newer
 * page (src/views/entry.ts).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import type nock from 'nock';

import type { Entry, Scope } from '../../src/types';
import { click, gate, until } from '../support/act';
import {
  mountConsole,
  settled,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const FIXTURES = join(__dirname, '..', 'fixtures');
const read = <T>(file: string): T =>
  JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as T;

/** Alice's entry, as the ldap-rest tested answers it: in two groups. */
const alice = read<{ body: Entry }>('contract/users-alice.json').body;
/** Alice in a directory that keeps no `memberOf`. */
const aliceUnlisted = (): Entry => {
  const entry: Entry = { ...alice };
  delete entry.memberOf;
  return entry;
};
/**
 * Alice moved to Human Resources, where the QA stack seeds a helpdesk (Henry)
 * and a reader (Iris) whose scopes are recorded (#424).
 */
const inHumanResources = (): Entry => ({
  ...alice,
  twakeDepartmentLink: 'ou=Human Resources,ou=organization,dc=example,dc=com',
  twakeDepartmentPath: 'Human Resources',
});

/** The configuration the ldap-rest tested serves, to be changed by a test. */
interface Config {
  features: {
    ldapFlatGeneric: {
      flatResources: { name: string; base: string; [key: string]: unknown }[];
    };
    [feature: string]: unknown;
  };
  [key: string]: unknown;
}
const config = (): Config => read<Config>('config.json');

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const users = 'ou=users,dc=example,dc=com';
const groupsBase = 'ou=groups,dc=example,dc=com';
const positions = 'ou=positions,dc=example,dc=com';
const bob = `uid=bob,${users}`;
const staff = `cn=staff,${groupsBase}`;

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** The calls of a method of the client. */
const callsOf = (calls: string[], method: string): string[] =>
  calls.filter(call => call.startsWith(`${method}(`));

/** The card drawn, as markup; empty while there is none. */
const card = (root: HTMLElement): string =>
  root.querySelector('[data-main] [data-detail]')?.innerHTML ?? '';

/** The heading of the card, none while there is no card. */
const heading = (root: HTMLElement): string | undefined =>
  root
    .querySelector('[data-main] [data-detail] .dc-detail-title h2')
    ?.textContent?.trim() ?? undefined;

/** Open an address, as a link or a typed address does. */
const visit = async (root: HTMLElement, hash: string): Promise<void> => {
  window.location.hash = `#/${hash}`;
  await settled(root);
};

/** An answer for one path, decoded, whatever its query. */
const at =
  (wanted: string) =>
  (uri: string): boolean =>
    decodeURIComponent(uri.split('?')[0]) === wanted;

/** The search of an account's groups, made when it keeps no `memberOf`. */
const membershipsOf =
  (dn: string) =>
  (uri: string): boolean =>
    decodeURIComponent(uri).startsWith(
      `/api/v1/ldap/groups?match=(member=${dn})`
    );

/** The list a card asks for its groups, whether by member or by name. */
const groupsList = (uri: string): boolean =>
  decodeURIComponent(uri).startsWith('/api/v1/ldap/groups?match=');

describe('views/entry', () => {
  describe('the card', () => {
    it('should draw the entry, title the tab after it, and lead Back to its list', async () => {
      document.title = 'Twake Directory Manager';
      const { root, calls } = await mountConsole({
        hash: 'users/alice',
        account: alice,
      });
      expect(heading(root)).to.equal('Alice Moreau');
      expect(document.title).to.equal('Alice Moreau — Twake Directory Manager');
      // A pointer is named, not shown as its DN.
      expect(card(root))
        .to.include('Sales Representative')
        .and.include('<h3>Groups</h3>');
      expect(callsOf(calls, 'get')).to.include('get(users, alice)');
      click(root, '[data-main] [data-back]');
      await until(() => window.location.hash === '#/users');
      await settled(root);
      expect(root.querySelector('[data-main] [data-detail]')).to.equal(null);
    });

    it('should say an entry that is not there in plain words, and any other failure as one', async () => {
      for (const [status, body, error] of [
        [404, { error: 'No such entry' }, false],
        [500, { error: 'Internal error' }, true],
      ] as const) {
        const { root, unmount } = await mountConsole({
          hash: 'users/ghost',
          answers: server => {
            server.get('/api/v1/ldap/users/ghost').reply(status, body);
          },
        });
        const said = root.querySelector('[data-main] .dc-empty');
        expect(said, String(status)).to.not.equal(null);
        expect(
          said?.classList.contains('dc-error-block'),
          String(status)
        ).to.equal(error);
        expect(root.querySelector('[data-main] [data-detail]')).to.equal(null);
        unmount();
      }
    });

    it('should draw no card over the page asked for after it, read first', async () => {
      // Opening an entry, then another before the first answered, put
      // whichever answered last on screen, under the other's address.
      const held = gate();
      const { root, idle } = await mountConsole({
        answers: server => {
          server.get('/api/v1/ldap/users/alice').reply(async () => {
            await held.opened;
            return [200, alice];
          });
          server.get('/api/v1/ldap/users/bob').reply(200, {
            dn: bob,
            uid: 'bob',
            cn: 'Bob Durand',
            displayName: 'Bob Durand',
            twakeDepartmentLink: sales,
          });
        },
      });
      window.location.hash = '#/users/alice';
      await until(() => !!root.querySelector('[data-main] .dc-empty'));
      await visit(root, 'users/bob');
      await until(() => heading(root) === 'Bob Durand');
      held.open();
      await idle();
      expect(heading(root)).to.equal('Bob Durand');
      expect(window.location.hash).to.equal('#/users/bob');
      expect(toast(root)).to.equal('');
    });

    it('should draw no card over the page asked for after it, its groups searched first', async () => {
      // Read, but its groups still searched for: the card waits for them.
      const held = gate();
      document.title = 'Twake Directory Manager';
      const { root, idle } = await mountConsole({
        answers: server => {
          server.get('/api/v1/ldap/users/alice').reply(200, aliceUnlisted());
          server.get(membershipsOf(String(alice.dn))).reply(async () => {
            await held.opened;
            return [200, { staff: { dn: staff, cn: 'staff' } }];
          });
          server.get('/api/v1/ldap/users/bob').reply(200, {
            dn: bob,
            uid: 'bob',
            cn: 'Bob Durand',
            displayName: 'Bob Durand',
            twakeDepartmentLink: sales,
          });
        },
      });
      await visit(root, 'users/alice');
      expect(heading(root)).to.equal(undefined);
      await visit(root, 'users/bob');
      await until(() => heading(root) === 'Bob Durand');
      held.open();
      await idle();
      expect(heading(root)).to.equal('Bob Durand');
      expect(document.title).to.equal('Bob Durand — Twake Directory Manager');
      expect(card(root)).to.not.include(staff);
      expect(toast(root)).to.equal('');
    });

    it('should close its More menu on a click elsewhere', async () => {
      // The menu listens on the document while it is open (#254). Left open
      // with the card, it keeps listening until the next press anywhere,
      // which takes the listener away: nothing on the page tells it, so no
      // test here can see it.
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
      });
      const more = (): HTMLElement | null =>
        root.querySelector<HTMLElement>('[data-main] [data-more]');
      more()?.click();
      expect(more()?.getAttribute('aria-expanded')).to.equal('true');
      root
        .querySelector('[data-main] [data-back]')
        ?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(more()?.getAttribute('aria-expanded')).to.equal('false');
    });
  });

  describe('an account administering nothing', () => {
    const nobody: Scope = {
      user: 'alice',
      unrestricted: false,
      described: true,
      branches: [],
      entities: [],
    };
    const notice =
      'You administer no branch: there is nothing here for you to manage.';

    it('should say there is nothing to manage, and read nothing the server would refuse', async () => {
      // Moved from the shell's stub test: the card answered in red with the
      // server's "Token does not have permission on this branch".
      const { root, calls } = await mountConsole({
        hash: 'users/bob',
        scope: nobody,
      });
      expect(root.querySelector('[data-main]')?.textContent).to.include(notice);
      expect(callsOf(calls, 'get')).to.deep.equal([]);
    });

    it('should still read for an unrestricted or undescribed scope, which names no branch either', async () => {
      for (const scope of [
        { ...nobody, unrestricted: true },
        { ...nobody, described: false },
      ]) {
        const { root, calls, unmount } = await mountConsole({
          hash: 'users/bob',
          scope,
          account: { dn: bob, uid: 'bob' },
        });
        expect(callsOf(calls, 'get')).to.include('get(users, bob)');
        expect(root.querySelector('[data-main]')?.textContent).to.not.include(
          notice
        );
        unmount();
      }
    });
  });

  describe('reference data, for a local administrator', () => {
    /** Sophie Martin, administrator of Sales, writing the positions or not. */
    const scoped = (create: boolean): Scope => ({
      user: 'uid=sophie.martin,ou=users,dc=example,dc=com',
      unrestricted: false,
      described: true,
      branches: [{ dn: sales, read: true, write: true, delete: true }],
      entities: [{ name: 'positions', base: positions, create }],
    });
    const readOnly =
      'Reference data is kept outside the console: you can read it and use it in forms';

    /**
     * The list of the positions, then the card of one, as this scope sees
     * them: what each says, as text and markup.
     */
    const views = async (
      options: Partial<MountOptions>
    ): Promise<{ list: string; card: string }> => {
      const { root } = await mountConsole({
        ...options,
        hash: 'positions',
        answers: server => {
          options.answers?.(server);
          server
            .get(at('/api/v1/ldap/positions'))
            .reply(200, { Administrator: { cn: 'Administrator' } });
          server.get('/api/v1/ldap/positions/Administrator').reply(200, {
            dn: `cn=Administrator,${positions}`,
            cn: 'Administrator',
          });
        },
      });
      const list = root.querySelector('[data-main]')?.textContent ?? '';
      await visit(root, 'positions/Administrator');
      await until(() => heading(root) === 'Administrator');
      return { list, card: card(root) };
    };

    it('should offer no Edit nor Delete the server would refuse, and say why', async () => {
      // Edit was offered on a position, to the administrator of Sales, and
      // Save refused: reference data lies outside every department (#167).
      const { list, card } = await views({ scope: scoped(false) });
      expect(list).to.include(readOnly);
      expect(card).to.include(readOnly);
      expect(card).to.not.include('data-edit');
      expect(card).to.not.include('data-delete');
    });

    it('should withhold them in a directory with no tree, without calling it reference data', async () => {
      // Every collection is put forward there: the line would be untrue.
      const served = config();
      delete served.features.ldapOrganizations;
      delete served.features.ldapGroups;
      served.features.ldapFlatGeneric.flatResources =
        served.features.ldapFlatGeneric.flatResources.filter(
          resource => resource.base === positions
        );
      const { list, card } = await views({
        scope: scoped(false),
        answers: server => {
          server.get('/api/v1/config').reply(200, served);
        },
      });
      expect(card).to.not.include('data-edit');
      expect(card).to.not.include(readOnly);
      expect(list).to.not.include(readOnly);
    });

    it('should give no reason when the scope could not be read', async () => {
      // The banner says the scope is unavailable; every action is withheld
      // already.
      const { list, card } = await views({
        answers: server => {
          server
            .get('/api/v1/authz/scope')
            .reply(503, { error: 'Service Unavailable' });
        },
      });
      expect(list).to.not.include(readOnly);
      expect(card).to.not.include(readOnly).and.not.include('data-edit');
    });

    it('should offer them to whoever the scope lets write them', async () => {
      const { list, card } = await views({ scope: scoped(true) });
      expect(list).to.not.include(readOnly);
      expect(card).to.include('data-edit');
      expect(card).to.not.include(readOnly);
    });
  });

  describe('a group’s members on its card', () => {
    /** The groups' branch, read only or written. */
    const groupsScope = (write: boolean): Scope => ({
      user: 'uid=alice,ou=users,dc=example,dc=com',
      unrestricted: false,
      described: true,
      branches: [{ dn: groupsBase, read: true, write }],
      entities: [],
    });

    /** The card of staff, holding these members, as this scope sees it. */
    const shown = async (
      scope: Scope | null,
      member: string[] = [bob]
    ): Promise<Mounted> =>
      mountConsole({
        hash: 'groups/staff',
        scope,
        answers: (server: nock.Scope) => {
          server
            .get('/api/v1/ldap/groups/staff')
            .reply(200, { dn: staff, cn: 'staff', member });
        },
      });

    it('should offer a delegated group its members, but not Edit', async () => {
      const delegated: Scope = {
        ...groupsScope(false),
        delegatedGroups: [{ dn: staff, manageMembers: true }],
      };
      const mounted = await shown(delegated);
      const html = card(mounted.root);
      expect(html).to.include('data-add-members');
      expect(html).to.include('aria-label="Remove bob from staff"');
      expect(html).to.include(
        'You manage the members from your organizations; the other members are hidden'
      );
      expect(html).to.not.include('data-edit');
      expect(html).to.not.include('data-delete');
      mounted.unmount();
    });

    it('should not link an organization the caller cannot read', async () => {
      // all-staff is attached to the top organization and delegates its
      // members to Sales and Engineering. Sophie reads Sales only: the path
      // and Engineering are names, Sales is a link (#331).
      const allStaff = `cn=all-staff,${groupsBase}`;
      const engineering = `ou=Engineering,${top}`;
      const scope: Scope = {
        user: 'uid=sophie.martin,ou=users,dc=example,dc=com',
        unrestricted: false,
        described: true,
        branches: [{ dn: sales, read: true, write: true }],
        delegatedGroups: [{ dn: allStaff, manageMembers: true }],
        entities: [],
      };
      const mounted = await mountConsole({
        hash: 'groups/all-staff',
        scope,
        answers: (server: nock.Scope) => {
          server.get('/api/v1/ldap/groups/all-staff').reply(200, {
            dn: allStaff,
            cn: 'all-staff',
            twakeDepartmentLink: top,
            twakeDepartmentPath: 'organization',
            twakeGroupAdminOrgLink: [sales, engineering],
            member: [],
          });
        },
      });
      const html = card(mounted.root);
      const href = (dn: string): string =>
        `href="#/organizations/${encodeURIComponent(dn)}"`;
      expect(html).to.include(href(sales));
      expect(html).to.not.include(href(engineering));
      expect(html).to.not.include(href(top));
      expect(html).to.include('>Engineering<');
      expect(html).to.include('>organization<');
      mounted.unmount();
    });

    it('should offer the ×s and Add members… to whoever writes the group only', async () => {
      // Read-only, as the server judges it: neither is offered (#168). The
      // removal the × sends: in test/actions/groups.test.ts.
      const read = await shown(groupsScope(false));
      expect(card(read.root)).to.match(/<h3>[^<]+ \(1\)<\/h3>/);
      expect(card(read.root)).to.not.include('data-add-members');
      expect(card(read.root)).to.not.include('dc-relation-remove');
      read.unmount();
      // The same branch written: the right is what decides.
      const writer = await shown(groupsScope(true));
      expect(card(writer.root)).to.include('data-add-members');
      writer.unmount();
      const written = await shown(null);
      expect(card(written.root))
        .to.include('data-add-members')
        .and.include('aria-label="Remove bob from staff"');
    });

    it('should neither count nor offer to remove the empty member', async () => {
      // groupOfNames needs one: ldap-rest writes the empty DN for none.
      const { root } = await shown(null, ['', bob]);
      expect(card(root)).to.match(/<h3>[^<]+ \(1\)<\/h3>/);
      expect(card(root).match(/dc-relation-remove/g) ?? []).to.have.length(1);
    });

    it('should leave a flat entity’s members to its form', async () => {
      // A team mailbox has no route for one member: saved whole.
      const served = config();
      const groups = served.features.ldapGroups as {
        schema: { attributes: object };
      };
      served.features.ldapFlatGeneric.flatResources.push({
        name: 'twakeMailbox',
        singularName: 'mailbox',
        pluralName: 'mailboxes',
        mainAttribute: 'cn',
        objectClass: ['top', 'groupOfNames'],
        base: 'ou=mailboxes,dc=example,dc=com',
        schema: { attributes: groups.schema.attributes },
        endpoints: {
          list: '/api/v1/ldap/mailboxes',
          get: '/api/v1/ldap/mailboxes/:id',
        },
      });
      const { root } = await mountConsole({
        hash: 'mailboxes/staff',
        scope: null,
        answers: server => {
          server.get('/api/v1/config').reply(200, served);
          server.get('/api/v1/ldap/mailboxes/staff').reply(200, {
            dn: 'cn=staff,ou=mailboxes,dc=example,dc=com',
            cn: 'staff',
            member: [bob],
          });
        },
      });
      expect(card(root)).to.include(`data-relation="${bob}"`);
      expect(card(root)).to.not.include('data-add-members');
      expect(card(root)).to.not.include('dc-relation-remove');
    });
  });

  describe('a group’s members table (#416)', () => {
    const alice_ = `uid=alice,${users}`;
    const nested = `cn=all-staff,${groupsBase}`;
    const listed = (path: string) => (uri: string) =>
      decodeURIComponent(uri).startsWith(`/api/v1/ldap/${path}?match=(|`);
    /** The identifiers a users list by `ids=` names, none for another call. */
    const idsOf = (uri: string): string[] | undefined => {
      const { pathname, searchParams } = new URL(uri, 'http://server');
      const ids = searchParams.get('ids');
      return pathname === '/api/v1/ldap/users' && ids !== null
        ? ids.split(',')
        : undefined;
    };
    /**
     * Answer the users list by `ids=` (ldap-rest 2.11.0) with the accounts
     * given it names, and record what each call named and asked for.
     */
    const accounts = (
      server: nock.Scope,
      held: Entry[],
      asked: string[][] = [],
      attributes: string[] = []
    ): void => {
      server
        .get(uri => idsOf(uri) !== undefined)
        .times(Infinity)
        .reply(uri => {
          const ids = idsOf(uri) ?? [];
          asked.push(ids);
          attributes.push(
            new URL(uri, 'http://server').searchParams.get('attributes') ?? ''
          );
          return [
            200,
            Object.fromEntries(
              held
                .filter(entry => ids.includes(String(entry.uid)))
                .map(entry => [String(entry.uid), entry])
            ),
          ];
        });
    };

    /** The card of staff, its members read by the batch lists. */
    const shown = (
      member: string[],
      hash = 'groups/staff',
      asked: string[][] = [],
      attributes: string[] = []
    ): Promise<Mounted> =>
      mountConsole({
        hash,
        scope: null,
        answers: (server: nock.Scope) => {
          server
            .get('/api/v1/ldap/groups/staff')
            .reply(200, { dn: staff, cn: 'staff', member });
          // A flat list takes no raw filter: the accounts are read by `ids=`.
          accounts(
            server,
            [
              {
                dn: alice_,
                uid: 'alice',
                displayName: 'Alice Moreau',
                mail: 'alice@example.com',
                twakeAccountStatus:
                  'cn=active,ou=twakeAccountStatus,ou=nomenclature,dc=example,dc=com',
              },
              {
                dn: bob,
                uid: 'bob',
                displayName: 'Bob Schneider',
                mail: 'bob@example.com',
                twakeAccountStatus:
                  'cn=disabled,ou=twakeAccountStatus,ou=nomenclature,dc=example,dc=com',
              },
            ],
            asked,
            attributes
          );
          server.get(listed('groups')).reply(200, {
            'all-staff': {
              dn: nested,
              cn: 'all-staff',
              mail: 'all-staff@lists.example.com',
            },
          });
        },
      });

    /** The cells of each row of the table, as text. */
    const rows = (root: HTMLElement): string[][] =>
      Array.from(
        root.querySelectorAll('[data-detail] [data-members] tbody tr')
      ).map(row =>
        Array.from(row.querySelectorAll('td')).map(
          cell => cell.textContent?.replace(/\s+/g, ' ').trim() ?? ''
        )
      );

    it('should name each member, with its address, its state and its kind', async () => {
      const asked: string[][] = [];
      const attributes: string[] = [];
      const { root, calls } = await shown(
        [alice_, bob, nested],
        undefined,
        asked,
        attributes
      );
      expect(rows(root)).to.deep.equal([
        ['Alice Moreau', 'alice', 'alice@example.com', 'Active', '×'],
        ['Bob Schneider', 'bob', 'bob@example.com', 'Disabled', '×'],
        [
          'all-staff Group',
          'all-staff',
          'all-staff@lists.example.com',
          '',
          '×',
        ],
      ]);
      expect(card(root)).to.include('dc-state-disabled');
      expect(card(root)).to.include('<h3>Members (3)</h3>');
      expect(card(root)).to.include('data-export-members');
      // The card asked for the members once, not one read per member from
      // the console (the client batches the groups and reads the accounts).
      expect(callsOf(calls, 'memberEntries')).to.have.length(1);
      // Both accounts in one list by `ids=`, asking the table's columns only
      expect(asked).to.deep.equal([['alice', 'bob']]);
      expect(attributes).to.deep.equal([
        'uid,displayName,mail,twakeAccountStatus',
      ]);
    });

    it('should name a member the lists did not answer by its identifier', async () => {
      // Out of the reader's reach, or gone: the card said nothing more.
      const ghost = `uid=ghost,${users}`;
      const { root } = await shown([ghost]);
      expect(rows(root)).to.deep.equal([['ghost', 'ghost', '', '', '×']]);
      expect(toast(root)).to.equal('');
    });

    it('should say members could not be read when a list fails', async () => {
      // A list refused (a URL too long for a proxy, a server error) leaves
      // its members named by their identifier, and the card says so.
      const { root } = await mountConsole({
        hash: 'groups/staff',
        scope: null,
        answers: (server: nock.Scope) => {
          server
            .get('/api/v1/ldap/groups/staff')
            .reply(200, { dn: staff, cn: 'staff', member: [bob] });
          server
            .get(uri => idsOf(uri) !== undefined)
            .reply(414, 'URI Too Long');
        },
      });
      expect(rows(root)).to.deep.equal([['bob', 'bob', '', '', '×']]);
      expect(toast(root)).to.equal(
        'Some members could not be read: they are shown by their identifier alone.'
      );
    });

    it('should page the members like the lists, from 26', async () => {
      const many = Array.from(
        { length: 30 },
        (_, index) => `uid=m${index},${users}`
      );
      const { root } = await shown(many);
      expect(rows(root)).to.have.length(25);
      expect(
        root.querySelector('[data-detail] .dc-count')?.textContent
      ).to.match(/1.*25.*30/);
      click(root, '[data-members-page="1"]');
      await until(() => rows(root).length === 5);
      expect(rows(root).map(row => row[1])).to.deep.equal(
        many.slice(25).map(dn => dn.slice(4, dn.indexOf(',')))
      );
      expect(
        root
          .querySelector<HTMLButtonElement>('[data-members-page="1"]')
          ?.hasAttribute('disabled')
      ).to.equal(true);
      // A group of twenty-five has no pager.
      const { root: small } = await shown(many.slice(0, 25));
      expect(small.querySelector('[data-members-page]')).to.equal(null);
    });

    it('should export the rows as <group>-members.csv', async () => {
      const { root } = await shown([alice_, nested]);
      const originalCreate = URL.createObjectURL;
      const originalRevoke = URL.revokeObjectURL;
      let captured: Blob | undefined;
      let name = '';
      URL.createObjectURL = (blob: Blob): string => {
        captured = blob;
        return 'blob:stub';
      };
      URL.revokeObjectURL = () => undefined;
      const clicked = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
        name = this.download;
      };
      try {
        click(root, '[data-export-members]');
        await until(() => name !== '');
      } finally {
        URL.createObjectURL = originalCreate;
        URL.revokeObjectURL = originalRevoke;
        HTMLAnchorElement.prototype.click = clicked;
      }
      expect(name).to.equal('staff-members.csv');
      expect(await captured?.text()).to.equal(
        '﻿Identifier,Full name,Email,Kind\r\n' +
          'alice,Alice Moreau,alice@example.com,Account\r\n' +
          'all-staff,all-staff,all-staff@lists.example.com,Group\r\n'
      );
    });

    it('should name the members of a flat entity as a group’s', async () => {
      // A team mailbox holds members as a group does: its table is read too.
      const served = config();
      const groups = served.features.ldapGroups as {
        schema: { attributes: object };
      };
      served.features.ldapFlatGeneric.flatResources.push({
        name: 'twakeMailbox',
        singularName: 'mailbox',
        pluralName: 'mailboxes',
        mainAttribute: 'cn',
        objectClass: ['top', 'groupOfNames'],
        base: 'ou=mailboxes,dc=example,dc=com',
        schema: { attributes: groups.schema.attributes },
        endpoints: {
          list: '/api/v1/ldap/mailboxes',
          get: '/api/v1/ldap/mailboxes/:id',
        },
      });
      const { root } = await mountConsole({
        hash: 'mailboxes/staff',
        scope: null,
        answers: server => {
          server.get('/api/v1/config').reply(200, served);
          server.get('/api/v1/ldap/mailboxes/staff').reply(200, {
            dn: 'cn=staff,ou=mailboxes,dc=example,dc=com',
            cn: 'staff',
            member: [bob],
          });
          accounts(server, [
            { dn: bob, uid: 'bob', displayName: 'Bob Schneider' },
          ]);
        },
      });
      expect(rows(root)).to.deep.equal([['Bob Schneider', 'bob', '', '']]);
    });

    it('should read only the page shown, and the rest for the export', async () => {
      // Opening a card of sixty members costs one page's names, not sixty.
      const many = Array.from(
        { length: 60 },
        (_, index) => `uid=m${index},${users}`
      );
      const asked: string[][] = [];
      const { root } = await mountConsole({
        hash: 'groups/staff',
        scope: null,
        answers: (server: nock.Scope) => {
          server
            .get('/api/v1/ldap/groups/staff')
            .reply(200, { dn: staff, cn: 'staff', member: many });
          // None found: each row keeps its identifier.
          accounts(server, [], asked);
        },
      });
      const names = (from: number, to: number): string[] =>
        many.slice(from, to).map(dn => dn.slice(4, dn.indexOf(',')));
      // A page is one list by `ids=`, not a read per row.
      expect(asked).to.deep.equal([names(0, 25)]);
      click(root, '[data-members-page="1"]');
      await until(() => asked.flat().length === 50);
      expect(asked).to.deep.equal([names(0, 25), names(25, 50)]);
      // The page is drawn once its members are read: an export clicked
      // before would read those still in flight a second time.
      await until(
        () =>
          root
            .querySelector('[data-main] [data-member-id]')
            ?.textContent?.trim() === 'm25'
      );
      // Export members reads the members no page has shown yet.
      const originalCreate = URL.createObjectURL;
      URL.createObjectURL = (): string => 'blob:stub';
      const clicked = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        return undefined;
      };
      try {
        click(root, '[data-export-members]');
        expect(
          root
            .querySelector<HTMLButtonElement>('[data-export-members]')
            ?.hasAttribute('disabled')
        ).to.equal(true);
        await until(() => asked.flat().length === 60);
        await until(
          () =>
            !root
              .querySelector<HTMLButtonElement>('[data-export-members]')
              ?.hasAttribute('disabled')
        );
      } finally {
        URL.createObjectURL = originalCreate;
        HTMLAnchorElement.prototype.click = clicked;
      }
      expect(asked).to.deep.equal([names(0, 25), names(25, 50), names(50, 60)]);
    });

    it('should keep the × working on the page turned to', async () => {
      const many = Array.from(
        { length: 30 },
        (_, index) => `uid=m${index},${users}`
      );
      const { root } = await shown(many);
      click(root, '[data-members-page="1"]');
      await until(() => rows(root).length === 5);
      expect(
        root.querySelector('[data-leave]')?.getAttribute('aria-label')
      ).to.equal('Remove m25 from staff');
    });
  });

  describe('an account’s groups', () => {
    /** Alice's card, her groups read as the server answers. */
    const searched = (
      memberOf: string[] | undefined,
      answer: (search: nock.Interceptor) => void
    ): Promise<Mounted> =>
      mountConsole({
        hash: 'users/alice',
        answers: server => {
          server
            .get('/api/v1/ldap/users/alice')
            .reply(
              200,
              memberOf ? { ...aliceUnlisted(), memberOf } : aliceUnlisted()
            );
          answer(server.get(groupsList));
        },
      });

    /** The groups a card read one by one, which it no longer should. */
    const groupReads = (calls: string[]): string[] =>
      callsOf(calls, 'get').filter(call => call.startsWith('get(groups'));

    it('should search the groups when the directory keeps no memberOf', async () => {
      // Without the memberof overlay the section was always empty (#70).
      for (const memberOf of [undefined, []]) {
        let asked = 0;
        const { root, unmount, calls } = await searched(memberOf, search => {
          search.reply(() => {
            asked += 1;
            return [200, { staff: { dn: staff, cn: 'staff' } }];
          });
        });
        await until(() => !!heading(root));
        expect(asked).to.equal(1);
        expect(groupReads(calls)).to.deep.equal([]);
        expect(card(root)).to.include('<h3>Groups</h3>');
        expect(card(root)).to.include(`data-relation="${staff}">staff<`);
        unmount();
      }
    });

    it('should read memberOf and ask the groups’ list once, not each group', async () => {
      let asked = 0;
      const { root, idle, calls } = await searched([staff], search => {
        search.reply(() => {
          asked += 1;
          return [200, { staff: { dn: staff, cn: 'staff' } }];
        });
      });
      await idle();
      expect(asked).to.equal(1);
      expect(groupReads(calls)).to.deep.equal([]);
      expect(card(root)).to.include(`data-relation="${staff}">staff<`);
    });

    it('should read every group of a card in one list call (#388)', async () => {
      // Showing each group's type and × used to make one GET per group,
      // each answering the whole group with its members.
      const allStaff = `cn=all-staff,${groupsBase}`;
      let asked = 0;
      const { root, idle, calls } = await searched(
        [staff, allStaff],
        search => {
          search.reply(() => {
            asked += 1;
            return [
              200,
              {
                staff: { dn: staff, cn: 'staff' },
                'all-staff': { dn: allStaff, cn: 'all-staff' },
              },
            ];
          });
        }
      );
      await idle();
      expect(asked).to.equal(1);
      expect(groupReads(calls)).to.deep.equal([]);
      expect(card(root))
        .to.include(`data-relation="${staff}"`)
        .and.include(`data-relation="${allStaff}"`);
    });

    it('should read the group the list left out, one by one', async () => {
      // A list may answer only part of the groups: a name no raw filter
      // holds, a size limit, a refusal. The others are read alone (#388).
      const allStaff = `cn=all-staff,${groupsBase}`;
      const { root, idle, calls } = await mountConsole({
        hash: 'users/alice',
        answers: server => {
          server
            .get('/api/v1/ldap/users/alice')
            .reply(200, { ...aliceUnlisted(), memberOf: [staff, allStaff] });
          server
            .get(groupsList)
            .reply(200, { staff: { dn: staff, cn: 'staff' } });
          server
            .get('/api/v1/ldap/groups/all-staff')
            .reply(200, { dn: allStaff, cn: 'all-staff' });
        },
      });
      await idle();
      expect(groupReads(calls)).to.deep.equal(['get(groups, all-staff)']);
      expect(card(root))
        .to.include(`data-relation="${staff}"`)
        .and.include(`data-relation="${allStaff}"`);
    });

    it('should take the × from the organization the list names (#388)', async () => {
      // The list asks for organizationLink for this: without it, the group's
      // parent is all the scope can judge, and the × would be missing.
      const scope: Scope = {
        user: 'uid=alice,ou=users,dc=example,dc=com',
        unrestricted: false,
        described: true,
        branches: [{ dn: sales, read: true, write: true }],
        entities: [],
      };
      const { root, idle } = await mountConsole({
        hash: 'users/alice',
        scope,
        answers: server => {
          server
            .get('/api/v1/ldap/users/alice')
            .reply(200, { ...aliceUnlisted(), memberOf: [staff] });
          server.get(groupsList).reply(200, {
            staff: { dn: staff, cn: 'staff', twakeDepartmentLink: sales },
          });
        },
      });
      await idle();
      expect(card(root)).to.include('dc-relation-remove');
    });

    it('should show the card, with no group, when the search is refused', async () => {
      // ldap-rest before 0.20.1 refuses a dot in the filter.
      const { root } = await searched(undefined, search => {
        search.reply(400, { error: 'Invalid match query' });
      });
      expect(heading(root)).to.equal('Alice Moreau');
      expect(card(root)).to.include('<h3>Groups</h3>');
      expect(card(root)).to.include('No related entry');
    });
  });

  describe('the lock the directory put on an account', () => {
    const aliceDn = 'uid=alice,ou=users,dc=example,dc=com';
    const statusPath = `/api/v1/users/${aliceDn}/password-status`;
    const unlockPath = `/api/v1/users/${aliceDn}/unlock`;
    const lockedAt = '2026-12-01T08:30:00.000Z';

    /** Alice's card, her lock lifted by `unlock` as the server answers it. */
    const locked = async (
      unlock: { status: number; body: unknown } = {
        status: 200,
        body: { success: true, message: 'Account unlocked' },
      },
      scope?: MountOptions['scope'],
      account: Entry = alice
    ): Promise<Mounted & { unlocked: () => number; asked: string[] }> => {
      let still = true;
      let unlocks = 0;
      // As sent, before nock's matching decodes them
      const asked: string[] = [];
      const mounted = await mountConsole({
        hash: 'users/alice',
        account,
        ...(scope ? { scope } : {}),
        answers: server => {
          server.get(at(statusPath)).reply(uri => {
            asked.push(uri);
            return [
              200,
              {
                dn: aliceDn,
                isLocked: still,
                lockedAt: still ? lockedAt : null,
                // The failures that locked her, cleared with the lock
                failureCount: still ? 3 : 0,
              },
            ];
          });
          server.post(at(unlockPath)).reply(uri => {
            asked.push(uri);
            unlocks += 1;
            if (unlock.status === 200) still = false;
            return [unlock.status, unlock.body];
          });
        },
      });
      await mounted.idle();
      return { ...mounted, unlocked: () => unlocks, asked };
    };

    it('should say the account is locked, and since when', async () => {
      const { root } = await locked();
      expect(
        root.querySelector('[data-main] [data-locked]')?.textContent
      ).to.equal('Locked');
      const notice =
        root.querySelector('[data-main] [data-lock-notice]')?.textContent ?? '';
      expect(notice).to.include('Locked on').and.include('2026');
      expect(root.querySelector('[data-main] [data-unlock]')).to.not.equal(
        null
      );
    });

    it('should unlock it, say so, and draw the card unlocked', async () => {
      const { root, idle, unlocked, asked } = await locked();
      click(root, '[data-main] [data-unlock]');
      // The card drawn again, its lock read anew
      await until(
        () =>
          toast(root) !== '' &&
          heading(root) === 'Alice Moreau' &&
          !root.querySelector('[data-main] [data-locked]')
      );
      await idle();
      expect(unlocked()).to.equal(1);
      // By DN, encoded whole: the server reads an id holding `=` as a DN
      const encoded = `/api/v1/users/${encodeURIComponent(aliceDn)}`;
      expect(asked).to.include(`${encoded}/password-status`);
      expect(asked).to.include(`${encoded}/unlock`);
      expect(toast(root)).to.equal(
        'Alice Moreau is unlocked and can sign in again.'
      );
      expect(root.querySelector('[data-main] [data-locked]')).to.equal(null);
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });

    it('should say a refusal, and leave the account locked', async () => {
      const { root, idle } = await locked({
        status: 403,
        body: { error: 'Forbidden' },
      });
      click(root, '[data-main] [data-unlock]');
      await until(
        () =>
          toast(root) !== '' &&
          !!root.querySelector('[data-main] [data-unlock]:not([disabled])')
      );
      await idle();
      expect(toast(root)).to.equal('The server refused: Forbidden');
      expect(root.querySelector('[data-main] [data-locked]')).to.not.equal(
        null
      );
      const unlock = root.querySelector<HTMLButtonElement>(
        '[data-main] [data-unlock]'
      );
      expect(unlock?.disabled).to.equal(false);
      // Back on Unlock, drawn after Edit
      expect(document.activeElement).to.equal(unlock);
    });

    it('should offer no Unlock once the lock has run out', async () => {
      // The directory keeps pwdAccountLockedTime until the next sign-in
      // after its pwdLockoutDuration: dated, and no longer a lock.
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
        answers: server => {
          server
            .get(at(statusPath))
            .reply(200, { dn: aliceDn, isLocked: false, lockedAt });
        },
      });
      expect(heading(root)).to.equal('Alice Moreau');
      expect(root.querySelector('[data-main] [data-locked]')).to.equal(null);
      expect(root.querySelector('[data-main] [data-lock-notice]')).to.equal(
        null
      );
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });

    it('should show the lock of a server that lifts none, and offer no Unlock', async () => {
      const served = JSON.parse(
        readFileSync(join(__dirname, '..', 'fixtures', 'config.json'), 'utf8')
      ) as {
        features: {
          ldapPasswordPolicy: { endpoints: Record<string, string> };
        };
      };
      delete served.features.ldapPasswordPolicy.endpoints.unlockUser;
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
        answers: server => {
          server.get('/api/v1/config').reply(200, served);
          server.get(at(statusPath)).reply(200, {
            dn: aliceDn,
            isLocked: true,
            lockedAt,
            failureCount: 3,
          });
        },
      });
      expect(root.querySelector('[data-main] [data-locked]')).to.not.equal(
        null
      );
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });

    it('should leave a dated lock with no failure to whoever set it', async () => {
      // A date written by hand, or by SCIM with --scim-user-lock-value: the
      // directory keeps no trace of who locked, and a lock it set follows
      // failures, which stay while it lasts.
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
        answers: server => {
          server.get(at(statusPath)).reply(200, {
            dn: aliceDn,
            isLocked: true,
            lockedAt,
            failureCount: 0,
          });
        },
      });
      expect(root.querySelector('[data-main] [data-locked]')).to.not.equal(
        null
      );
      const notice =
        root.querySelector('[data-main] [data-lock-notice]')?.textContent ?? '';
      expect(notice).to.include('Locked on').and.include('2026');
      expect(notice).to.include('not by failed sign-ins');
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });

    it('should leave a lock with no date to whoever set it', async () => {
      // The "locked forever" marker, set by SCIM's active: false or by hand:
      // Unlock would undo a deactivation.
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
        answers: server => {
          server
            .get(at(statusPath))
            .reply(200, { dn: aliceDn, isLocked: true, lockedAt: null });
        },
      });
      expect(root.querySelector('[data-main] [data-locked]')).to.not.equal(
        null
      );
      expect(
        root.querySelector('[data-main] [data-lock-notice]')?.textContent
      ).to.include('not by failed sign-ins');
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });

    it('should show the lock to a reader, but offer no Unlock', async () => {
      const { root } = await locked(undefined, {
        user: aliceDn,
        unrestricted: false,
        described: true,
        branches: [{ dn: users, read: true, write: false }],
        entities: [],
      });
      expect(root.querySelector('[data-main] [data-locked]')).to.not.equal(
        null
      );
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });

    it('should let the helpdesk of her organization unlock her (#424)', async () => {
      // Henry, the helpdesk of Human Resources, on Alice moved there
      const { root } = await locked(undefined, 'henry', inHumanResources());
      expect(root.querySelector('[data-main] [data-unlock]')).to.not.equal(
        null
      );
      expect(root.querySelector('[data-main] [data-edit]')).to.equal(null);
    });

    it('should tell the helpdesk why the server refused to unlock an account holding a role (#424)', async () => {
      const { root } = await locked(
        { status: 403, body: { error: 'Forbidden' } },
        'henry',
        inHumanResources()
      );
      click(root, '[data-main] [data-unlock]');
      await until(() => toast(root) !== '');
      expect(toast(root)).to.equal(
        'This account holds a role on an organization you do not administer: only its administrators can change it.'
      );
    });

    it('should keep the usual refusal for an administrator refused the same way', async () => {
      const { root } = await locked({
        status: 403,
        body: { error: 'Forbidden' },
      });
      click(root, '[data-main] [data-unlock]');
      await until(() => toast(root) !== '');
      expect(toast(root)).to.not.include('holds a role');
    });

    it('should draw the card as unlocked when the server cannot tell', async () => {
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
        answers: server => {
          server.get(at(statusPath)).reply(500, { error: 'Internal error' });
        },
      });
      expect(heading(root)).to.equal('Alice Moreau');
      expect(root.querySelector('[data-main] [data-locked]')).to.equal(null);
      expect(root.querySelector('[data-main] [data-unlock]')).to.equal(null);
    });
  });
});

describe('an account’s card, by the caller’s role on its organization (#424)', () => {
  const sales = 'ou=Sales,ou=organization,dc=example,dc=com';
  const engineering = 'ou=Engineering,ou=organization,dc=example,dc=com';
  /** The actions Alice's card offers under this scope. */
  const offered = async (
    scope: MountOptions['scope'],
    account: Entry = alice
  ): Promise<string[]> => {
    const { root, idle } = await mountConsole({
      hash: 'users/alice',
      account,
      scope,
    });
    await idle();
    return ['edit', 'password', 'status', 'delete'].filter(
      action => !!root.querySelector(`[data-main] [data-${action}]`)
    );
  };

  it('should offer the helpdesk a password and a state, and nothing else', async () => {
    // Henry, the helpdesk of Human Resources, as recorded
    expect(await offered('henry', inHumanResources())).to.deep.equal([
      'password',
      'status',
    ]);
  });

  it('should offer a reader nothing', async () => {
    // Iris, a reader of Human Resources, as recorded
    expect(await offered('iris', inHumanResources())).to.deep.equal([]);
  });

  it('should offer a reader nothing, even one who administers another branch', async () => {
    // Sophie, reader of Sales and administrator of Engineering: a scope the
    // QA stack does not seed
    expect(
      await offered({
        user: 'uid=sophie.martin,ou=users,dc=example,dc=com',
        unrestricted: false,
        described: true,
        branches: [
          { dn: sales, read: true, write: false, role: 'reader' },
          {
            dn: engineering,
            read: true,
            write: true,
            delete: true,
            role: 'admin',
          },
        ],
        entities: [],
      })
    ).to.deep.equal([]);
  });

  it('should offer the helpdesk of one organization nothing on an account of another it does not write', async () => {
    // Henry, the helpdesk of Human Resources and here the administrator of
    // Engineering, on an account of Sales: he writes somewhere, so only the
    // judgement of the account's own branch keeps Edit off its card.
    const inSales: Entry = {
      ...alice,
      twakeDepartmentLink: sales,
      twakeDepartmentPath: 'Sales',
    };
    const henry = read<Scope>('scopes/henry.json');
    const scope: Scope = {
      ...henry,
      branches: [
        ...henry.branches,
        {
          dn: engineering,
          read: true,
          write: true,
          delete: true,
          role: 'admin',
        },
      ],
    };
    expect(await offered(scope, inSales)).to.deep.equal([]);
    // Without a transit branch, the account is judged by its link or its
    // parent: neither is written.
    expect(await offered({ ...scope, transit: null }, inSales)).to.deep.equal(
      []
    );
  });

  it('should offer the administrator everything', async () => {
    expect(await offered('admin')).to.deep.equal([
      'edit',
      'password',
      'status',
      'delete',
    ]);
  });

  describe('the dates the server acts on (#427)', () => {
    /** What ldap-rest 2.10.0 says of its lifecycle task, the task on. */
    const lifecycle = {
      enabled: true,
      entities: {
        users: {
          disableDate: 'twakeDisableDate',
          deletionDate: 'twakeDeletionDate',
        },
      },
      endpoints: { upcoming: '/api/v1/lifecycle/upcoming' },
    };
    /** A day from today, as the directory stores it. */
    const inDays = (days: number): string =>
      `${new Date(Date.now() + days * 86_400_000)
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, '')}000000Z`;
    const scheduled = (root: HTMLElement): string[] =>
      Array.from(
        root.querySelectorAll('[data-main] [data-detail] [data-scheduled]')
      ).map(line => line.textContent ?? '');
    /** The day as the card says it, in UTC days. */
    const day = (stored: string): string =>
      new Intl.DateTimeFormat('en', {
        dateStyle: 'long',
        timeZone: 'UTC',
      }).format(
        new Date(
          Date.UTC(
            Number(stored.slice(0, 4)),
            Number(stored.slice(4, 6)) - 1,
            Number(stored.slice(6, 8))
          )
        )
      );

    it('should say when the account will be disabled and deleted, under its name', async () => {
      const disable = inDays(1);
      const deletion = inDays(40);
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: {
          ...alice,
          twakeDisableDate: disable,
          twakeDeletionDate: deletion,
        },
        lifecycle,
      });
      expect(scheduled(root)).to.deep.equal([
        `Will be disabled on ${day(disable)}`,
        `Will be deleted on ${day(deletion)}`,
      ]);
    });

    it('should not promise a disabling to an account already disabled', async () => {
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: {
          ...alice,
          twakeAccountStatus:
            'cn=disabled,ou=twakeAccountStatus,ou=nomenclature,dc=example,dc=com',
          twakeDisableDate: inDays(1),
          twakeDeletionDate: inDays(40),
        },
        lifecycle,
      });
      expect(scheduled(root)).to.deep.equal([
        `Will be deleted on ${day(inDays(40))}`,
      ]);
    });

    it('should say a date of today, and none already past', async () => {
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: {
          ...alice,
          twakeDisableDate: inDays(0),
          twakeDeletionDate: '20200101000000Z',
        },
        lifecycle,
      });
      expect(scheduled(root)).to.deep.equal([
        `Will be disabled on ${day(inDays(0))}`,
      ]);
    });

    it('should promise nothing on a server that does not act on the dates', async () => {
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: { ...alice, twakeDeletionDate: inDays(5) },
      });
      expect(heading(root)).to.equal('Alice Moreau');
      expect(scheduled(root)).to.deep.equal([]);
    });

    it('should promise nothing either when the server’s task is off', async () => {
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: { ...alice, twakeDeletionDate: inDays(5) },
        lifecycle: { ...lifecycle, enabled: false },
      });
      expect(heading(root)).to.equal('Alice Moreau');
      expect(scheduled(root)).to.deep.equal([]);
    });
  });
});
