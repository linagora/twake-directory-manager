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

import { chainSteps } from '../../src/console/administration';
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
            member: [],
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
          server
            .get('/api/v1/authz/delegations')
            .query({ entry: sales })
            .reply(200, {
              organizations: [],
              groups: [],
              effective: { admins: [sophie, admin], helpdesk: [], readers: [] },
              enclosing: false,
              truncated: false,
            });
          // Not read by the caller
          server
            .get('/api/v1/authz/delegations')
            .query({ entry: engineering })
            .reply(404, { error: 'Not found' });
          answerAccounts(server);
        },
      });

    it('should say who manages the members from each organization it delegates to, never reading its members', async () => {
      const mounted = await shown();
      const body = await open(mounted.root);
      expect(
        Array.from(body.querySelectorAll('[data-who-delegated]')).map(text)
      ).to.deep.equal([
        'Sales: Sophie Martin Account not active, Ada Admin',
        'Engineering: an organization you cannot read',
      ]);
      expect(
        Array.from(body.querySelectorAll('[data-who-organization]')).map(text)
      ).to.deep.equal(['organization Ada Admin — Administrator']);
      expect(body.querySelector('[data-who-enclosing]')).to.equal(null);
      // One request for the chain, one for each delegated organization
      expect(asked(mounted.calls)).to.have.length(3);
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
