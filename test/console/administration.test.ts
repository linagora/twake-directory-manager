/**
 * _Who administers this_, folded on a card (src/console/administration.ts,
 * #422): read once opened, the organizations holding the entry from its own
 * up, each holder once in the strongest role, what lies above the caller's
 * reach said without names, a group's delegations, and the caller's own
 * rights.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import type nock from 'nock';

import {
  chainSteps,
  delegatedCut,
  delegatedManagers,
} from '../../src/console/administration';
import { DELEGATIONS_LIMIT, type Delegations } from '../../src/api/delegations';
import type { Entry } from '../../src/types';
import { until } from '../support/act';
import { mountConsole, type Mounted } from '../support/mount';

const FIXTURES = join(__dirname, '..', 'fixtures');
/** Alice's entry, as the ldap-rest tested answers it: in Sales / France. */
const alice = (
  JSON.parse(
    readFileSync(join(FIXTURES, 'contract/users-alice.json'), 'utf8')
  ) as { body: Entry }
).body;

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const france = `ou=France,${sales}`;
const engineering = `ou=Engineering,${top}`;
const users = 'ou=users,dc=example,dc=com';
const admin = `uid=admin,${users}`;
const sophie = `uid=sophie.martin,${users}`;
const allStaff = 'cn=all-staff,ou=groups,dc=example,dc=com';

/** The holders' accounts, as their list answers them by `ids=`. */
const accounts: Entry[] = [
  { dn: admin, uid: 'admin', displayName: 'Ada Admin' },
  {
    dn: sophie,
    uid: 'sophie.martin',
    displayName: 'Sophie Martin',
    twakeAccountStatus:
      'cn=todelete,ou=twakeAccountStatus,ou=nomenclature,dc=example,dc=com',
  },
];

/** Answer the users list by `ids=` with the accounts it names. */
const answerAccounts = (server: nock.Scope): void => {
  const idsOf = (uri: string): string[] | undefined => {
    const { pathname, searchParams } = new URL(uri, 'http://server');
    const ids = searchParams.get('ids');
    return pathname === '/api/v1/ldap/users' && ids !== null
      ? ids.split(',')
      : undefined;
  };
  server
    .get(uri => idsOf(uri) !== undefined)
    .times(Infinity)
    .reply(uri => {
      const ids = idsOf(uri) ?? [];
      return [
        200,
        Object.fromEntries(
          accounts
            .filter(entry => ids.includes(String(entry.uid)))
            .map(entry => [String(entry.uid), entry])
        ),
      ];
    });
};

/** The fold on the card, and its body. */
const fold = (
  root: HTMLElement
): { fold: HTMLDetailsElement | null; body: HTMLElement | null } => {
  const details = root.querySelector<HTMLDetailsElement>(
    '[data-main] [data-administration]'
  );
  return {
    fold: details,
    body:
      details?.querySelector<HTMLElement>('[data-administration-body]') ?? null,
  };
};

/** Open the fold, as a click on its summary does, and wait for it to be read. */
const open = async (root: HTMLElement): Promise<HTMLElement> => {
  const { fold: details, body } = fold(root);
  if (!details || !body) throw new Error('no fold');
  details.open = true;
  details.dispatchEvent(new Event('toggle'));
  await until(() => !!body.querySelector('[data-who]'));
  return body;
};

/** The calls asking who holds a role. */
const asked = (calls: string[]): string[] =>
  calls.filter(call => call.startsWith('delegations('));

/** A text, its spaces as one. */
const text = (element: Element | null | undefined): string =>
  element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('console/administration', () => {
  describe('on an account’s card', () => {
    const shown = (scope: 'sophie.martin' | 'alice' = 'sophie.martin') =>
      mountConsole({
        hash: 'users/alice',
        account: alice,
        scope,
        answers: server => {
          server
            .get('/api/v1/authz/delegations')
            .query({ entry: String(alice.dn) })
            .reply(200, {
              // As the server answers Sophie: Sales / France names nobody,
              // the top is above her reach
              organizations: [
                {
                  dn: sales,
                  name: 'Sales',
                  path: 'Sales',
                  admins: [sophie],
                  helpdesk: [],
                  readers: [],
                },
              ],
              groups: [],
              effective: { admins: [sophie], helpdesk: [], readers: [] },
              enclosing: true,
              truncated: false,
            });
          answerAccounts(server);
        },
      });

    it('should be folded beside Technical details, and read only once opened', async () => {
      const { root, calls } = await shown();
      const { fold: details } = fold(root);
      expect(details).to.not.equal(null);
      expect(details?.open).to.equal(false);
      expect(text(details?.querySelector('summary'))).to.equal(
        'Who administers this'
      );
      // Its place: right after the technical details, in the same card
      expect(
        details?.previousElementSibling?.hasAttribute('data-technical')
      ).to.equal(true);
      expect(asked(calls)).to.deep.equal([]);

      const body = await open(root);
      expect(asked(calls)).to.deep.equal([
        `delegations(${JSON.stringify({ entry: alice.dn })})`,
      ]);
      const steps = Array.from(
        body.querySelectorAll('[data-who-organization]')
      );
      expect(steps.map(step => text(step))).to.deep.equal([
        'Sales Sophie Martin Account not active — Administrator',
      ]);
      expect(
        body.querySelector('[data-who-holder] a')?.getAttribute('href')
      ).to.equal('#/users/sophie.martin');
      // Above her reach: said, not named
      expect(text(body.querySelector('[data-who-enclosing]'))).to.include(
        'which you cannot read'
      );
      // Her own rights on Alice, as the card offers them
      expect(
        Array.from(body.querySelectorAll('[data-who-own] li')).map(text)
      ).to.deep.equal(['You can change it.', 'You can delete it.']);

      // Closed and opened again: not read twice
      const { fold: again } = fold(root);
      if (again) {
        again.open = false;
        again.dispatchEvent(new Event('toggle'));
        again.open = true;
        again.dispatchEvent(new Event('toggle'));
      }
      expect(asked(calls)).to.have.length(1);
    });

    it('should not be offered to whoever holds no branch', async () => {
      const { root } = await shown('alice');
      expect(fold(root).fold).to.equal(null);
    });
  });

  describe('on a group’s card', () => {
    const carol = `uid=carol,${users}`;
    const henry = `uid=henry,${users}`;
    const member = `uid=bob,${users}`;
    const subtree = (organizations: unknown[]) => ({
      organizations,
      groups: [],
      truncated: false,
    });
    const shown = (): Promise<Mounted> =>
      mountConsole({
        hash: 'groups/all-staff',
        scope: 'admin',
        answers: server => {
          server.get('/api/v1/ldap/groups/all-staff').reply(200, {
            dn: allStaff,
            cn: 'all-staff',
            twakeDepartmentLink: top,
            twakeDepartmentPath: 'organization',
            twakeGroupAdminOrgLink: [sales, engineering],
            member: [member],
          });
          server
            .get('/api/v1/authz/delegations')
            .query({ entry: allStaff })
            .reply(200, {
              organizations: [
                {
                  dn: top,
                  path: 'organization',
                  admins: [admin],
                  helpdesk: [],
                  readers: [],
                },
              ],
              groups: [],
              effective: { admins: [admin], helpdesk: [], readers: [] },
              enclosing: false,
              truncated: false,
            });
          // Sales and the organizations below it naming someone: Sophie on
          // Sales, Carol on Sales / France, Henry a helpdesk, who writes
          // nothing
          server
            .get('/api/v1/authz/delegations')
            .query({ base: sales, limit: '1000' })
            .reply(
              200,
              subtree([
                {
                  dn: sales,
                  path: 'Sales',
                  admins: [sophie],
                  helpdesk: [henry],
                  readers: [],
                },
                {
                  dn: france,
                  path: 'Sales / France',
                  admins: [carol],
                  helpdesk: [],
                  readers: [],
                },
              ])
            );
          // A subtree the caller does not read answers empty lists
          server
            .get('/api/v1/authz/delegations')
            .query({ base: engineering, limit: '1000' })
            .reply(200, subtree([]));
          answerAccounts(server);
        },
      });

    it('should say who manages the members from each organization it delegates to, never reading its members', async () => {
      const mounted = await shown();
      const before = mounted.calls.length;
      const body = await open(mounted.root);
      expect(
        Array.from(body.querySelectorAll('[data-who-delegated]')).map(text)
      ).to.deep.equal([
        'Sales: Sophie Martin Account not active',
        'Sales / France: carol',
        'Engineering: no administrator you can see',
      ]);
      // The administrator of the top, named above Sales, manages nothing
      // through the delegation
      expect(text(body.querySelector('.dc-who-delegated'))).to.not.include(
        'Ada Admin'
      );
      expect(
        Array.from(body.querySelectorAll('[data-who-organization]')).map(text)
      ).to.deep.equal(['organization Ada Admin — Administrator']);
      expect(body.querySelector('[data-who-enclosing]')).to.equal(null);
      // One request for the chain, one for each delegated organization's
      // subtree, the holders' names: the group's member is never asked for
      const opened = mounted.calls.slice(before);
      expect(asked(opened)).to.deep.equal([
        `delegations(${JSON.stringify({ entry: allStaff })})`,
        `delegations(${JSON.stringify({ base: sales, limit: 1000 })})`,
        `delegations(${JSON.stringify({ base: engineering, limit: 1000 })})`,
      ]);
      expect(opened.filter(call => call.includes(member))).to.deep.equal([]);
    });
  });

  describe('a delegating group’s managers', () => {
    it('should be the administrators named on the organization or below it, for their own members', () => {
      const carol = `uid=carol,${users}`;
      const henry = `uid=henry,${users}`;
      const managers = delegatedManagers(sales, {
        organizations: [
          // Named above: nothing through the delegation
          { dn: top, admins: [admin], helpdesk: [], readers: [] },
          // A helpdesk writes nothing
          { dn: sales, admins: [sophie], helpdesk: [henry], readers: [] },
          { dn: france, admins: [carol], helpdesk: [], readers: [] },
          // A reader only
          {
            dn: `ou=Germany,${sales}`,
            admins: [],
            helpdesk: [],
            readers: [henry],
          },
        ],
        groups: [],
        enclosing: false,
        truncated: false,
      });
      expect(
        managers.map(managing => [managing.organization.dn, managing.admins])
      ).to.deep.equal([
        [sales, [sophie]],
        [france, [carol]],
      ]);
    });
  });

  describe('a delegated organization cut short', () => {
    it('should be said for its organizations, not for the groups the answer lists', () => {
      const group = (index: number): Delegations['groups'][number] => ({
        dn: `cn=g${index},ou=groups,dc=example,dc=com`,
        organizations: [sales],
      });
      const answer = (organizations: number, groups: number): Delegations => ({
        organizations: Array.from({ length: organizations }, (_, index) => ({
          dn: `ou=o${index},${sales}`,
          admins: [],
          helpdesk: [],
          readers: [],
        })),
        groups: Array.from({ length: groups }, (_, index) => group(index)),
        enclosing: false,
        truncated: true,
      });
      // The groups reached the limit: no organization was left out.
      expect(delegatedCut([answer(3, DELEGATIONS_LIMIT)])).to.equal(false);
      expect(delegatedCut([answer(DELEGATIONS_LIMIT, 0)])).to.equal(true);
      expect(delegatedCut([{ ...answer(3, 0), truncated: false }])).to.equal(
        false
      );
    });
  });

  describe('elsewhere', () => {
    it('should not be offered on reference data, which no organization holds', async () => {
      const { root } = await mountConsole({
        hash: 'positions/Administrator',
        answers: server => {
          server.get('/api/v1/ldap/positions/Administrator').reply(200, {
            dn: 'cn=Administrator,ou=positions,dc=example,dc=com',
            cn: 'Administrator',
          });
        },
      });
      await until(() => !!root.querySelector('[data-main] [data-detail] h2'));
      expect(root.querySelector('[data-main] [data-technical]')).to.not.equal(
        null
      );
      expect(fold(root).fold).to.equal(null);
    });

    it('should read again on the next opening after a failed read', async () => {
      let asked_ = 0;
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
        scope: 'sophie.martin',
        answers: server => {
          server
            .get('/api/v1/authz/delegations')
            .query({ entry: String(alice.dn) })
            .reply(() =>
              ++asked_ === 1
                ? [500, { error: 'Internal error' }]
                : [
                    200,
                    {
                      organizations: [],
                      groups: [],
                      effective: { admins: [], helpdesk: [], readers: [] },
                      enclosing: true,
                      truncated: false,
                    },
                  ]
            );
          answerAccounts(server);
        },
      });
      const { fold: details, body } = fold(root);
      if (!details || !body) throw new Error('no fold');
      details.open = true;
      details.dispatchEvent(new Event('toggle'));
      await until(() => !!body.querySelector('.dc-error-block'));
      // The failure is said with the caller's own rights still
      expect(body.querySelector('[data-who-own]')).to.not.equal(null);
      details.open = false;
      details.dispatchEvent(new Event('toggle'));
      await open(root);
      expect(asked_).to.equal(2);
      expect(body.querySelector('[data-who-none]')).to.not.equal(null);
    });
  });

  describe('the chain', () => {
    it('should say each holder once, under the nearest organization naming their strongest role', () => {
      const steps = chainSteps(
        {
          organizations: [
            { dn: france, admins: [], helpdesk: [], readers: [sophie] },
            { dn: sales, admins: [sophie], helpdesk: [admin], readers: [] },
            { dn: top, admins: [admin], helpdesk: [], readers: [] },
          ],
          groups: [],
          effective: { admins: [sophie, admin], helpdesk: [], readers: [] },
          enclosing: false,
          truncated: false,
        },
        organization => organization.dn
      );
      expect(steps).to.deep.equal([
        { label: sales, holders: [{ dn: sophie, role: 'admins' }] },
        { label: top, holders: [{ dn: admin, role: 'admins' }] },
      ]);
    });
  });
});
