/**
 * The Overview's _Locked accounts_ and _Passwords expiring soon_ (#426),
 * mounted: each with its count, a name leading to the card, no row action,
 * an empty state, administrative locks left out, for the administrators and
 * the helpdesk of a branch and not for its readers (src/views/dashboard.ts,
 * src/components/passwordWatch.ts).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import type nock from 'nock';

import type {
  ExpiringAccount,
  LockedAccount,
} from '../../src/api/passwordPolicy';
import { formatInstant } from '../../src/format';
import type { Scope } from '../../src/types';
import { until } from '../support/act';
import {
  mountConsole,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const users = 'ou=users,dc=example,dc=com';

/**
 * As ldap-rest 2.10.0 lists them: carol locked after failures, dave earlier,
 * frank deactivated (the "locked forever" marker, no date) and grace locked
 * by a date written by hand, which holds no failure.
 */
const locked: LockedAccount[] = [
  {
    dn: `uid=dave,${users}`,
    uid: 'dave',
    displayName: 'Dave Okafor',
    lockedAt: '2026-12-10T08:00:00.000Z',
    failureCount: 5,
  },
  {
    dn: `uid=carol,${users}`,
    uid: 'carol',
    displayName: 'Carol Nguyen',
    mail: 'carol@example.com',
    lockedAt: '2026-12-11T09:15:00.000Z',
    failureCount: 5,
  },
  { dn: `uid=frank,${users}`, uid: 'frank', failureCount: 0 },
  {
    dn: `uid=grace,${users}`,
    uid: 'grace',
    lockedAt: '2026-12-01T00:00:00.000Z',
    failureCount: 0,
  },
];

const expiring: ExpiringAccount[] = [
  {
    dn: `uid=erin,${users}`,
    uid: 'erin',
    displayName: 'Erin Walsh',
    mail: 'erin@example.com',
    expiresAt: '2026-12-14T10:00:00.000Z',
    daysUntilExpiration: 2,
  },
  {
    dn: `uid=bob,${users}`,
    uid: 'bob',
    expiresAt: '2026-12-20T10:00:00.000Z',
    daysUntilExpiration: 8,
  },
  // Listed after bob by the server, which sorts by whole days left.
  {
    dn: `uid=hugo,${users}`,
    uid: 'hugo',
    expiresAt: '2026-12-20T08:00:00.000Z',
    daysUntilExpiration: 8,
  },
];

/**
 * The Overview mounted, the server listing these, each list counting how
 * often it was asked.
 */
const overview = async (
  options: MountOptions & {
    accounts?: LockedAccount[] | number;
    users?: ExpiringAccount[] | number;
  } = {}
): Promise<Mounted & { asked: string[] }> => {
  const { accounts = locked, users: soon = expiring, ...rest } = options;
  const asked: string[] = [];
  const mounted = await mountConsole({
    scope: 'admin',
    ...rest,
    answers: (server: nock.Scope) => {
      rest.answers?.(server);
      server.get('/api/v1/password-policy/locked-accounts').reply(() => {
        asked.push('locked');
        return typeof accounts === 'number'
          ? [accounts, { error: 'down' }]
          : [200, { accounts }];
      });
      server.get('/api/v1/password-policy/expiring-soon').reply(() => {
        asked.push('expiring');
        return typeof soon === 'number'
          ? [soon, { error: 'down' }]
          : [200, { warningDays: 14, users: soon }];
      });
    },
  });
  await mounted.idle();
  return { ...mounted, asked };
};

/** A section, none when it is not drawn. */
const section = (
  root: HTMLElement,
  kind: 'locked' | 'expiring'
): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[data-${kind}-section]`);

/** Its rows, each its cells' text. */
const rows = (root: HTMLElement, kind: 'locked' | 'expiring'): string[][] =>
  Array.from(section(root, kind)?.querySelectorAll('tbody tr') ?? []).map(row =>
    Array.from(row.querySelectorAll('td')).map(
      cell => cell.textContent?.trim() ?? ''
    )
  );

const at = (iso: string): string => formatInstant(iso, 'en') ?? '';

describe('views/dashboard: locked accounts and passwords expiring soon (#426)', () => {
  it('should list the accounts locked after failures, latest first, administrative locks left out', async () => {
    const { root } = await overview();
    const shown = section(root, 'locked');
    expect(shown?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (2)'
    );
    expect(rows(root, 'locked')).to.deep.equal([
      [
        'Carol Nguyen',
        'carol',
        'carol@example.com',
        at('2026-12-11T09:15:00.000Z'),
        '5',
      ],
      ['Dave Okafor', 'dave', '', at('2026-12-10T08:00:00.000Z'), '5'],
    ]);
    // Named by its heading, each name leading to the card, nothing else to
    // press: Unlock is on the card.
    expect(
      shown?.querySelector('table')?.getAttribute('aria-labelledby')
    ).to.equal(shown?.querySelector('h2')?.id);
    expect(
      Array.from(shown?.querySelectorAll('tbody a') ?? []).map(link =>
        link.getAttribute('href')
      )
    ).to.deep.equal(['#/users/carol', '#/users/dave']);
    expect(shown?.querySelectorAll('button').length).to.equal(0);
  });

  it('should list the passwords expiring within the server’s period, soonest first', async () => {
    const { root } = await overview();
    const shown = section(root, 'expiring');
    expect(shown?.querySelector('h2')?.textContent).to.equal(
      'Passwords expiring soon (3)'
    );
    expect(shown?.textContent).to.include('Within the next 14 days.');
    expect(rows(root, 'expiring')).to.deep.equal([
      [
        'Erin Walsh',
        'erin',
        'erin@example.com',
        at('2026-12-14T10:00:00.000Z'),
      ],
      // By the instant, two the same day; no display name: the identifier.
      ['hugo', 'hugo', '', at('2026-12-20T08:00:00.000Z')],
      ['bob', 'bob', '', at('2026-12-20T10:00:00.000Z')],
    ]);
    expect(shown?.querySelectorAll('button').length).to.equal(0);
    // After Upcoming's place, before what the caller manages.
    const headings = Array.from(root.querySelectorAll('[data-main] h2')).map(
      heading => heading.textContent
    );
    expect(headings.indexOf('Locked accounts (2)')).to.be.lessThan(
      headings.indexOf('Passwords expiring soon (3)')
    );
    expect(headings.indexOf('Passwords expiring soon (3)')).to.be.lessThan(
      headings.indexOf('What you can manage')
    );
  });

  it('should show the first 50 rows, and count the others', async () => {
    const many = Array.from({ length: 53 }, (_, index) => ({
      ...locked[0],
      dn: `uid=user${index},${users}`,
      uid: `user${index}`,
    }));
    const { root } = await overview({
      accounts: many,
      users: many.slice(0, 50).map(account => ({
        ...account,
        expiresAt: '2026-12-20T10:00:00.000Z',
        daysUntilExpiration: 8,
      })),
    });
    expect(section(root, 'locked')?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (53)'
    );
    expect(rows(root, 'locked').length).to.equal(50);
    expect(
      section(root, 'locked')?.querySelector('[data-locked-more]')?.textContent
    ).to.equal('And 3 more, not shown here.');
    // Fifty exactly: none left to count.
    expect(rows(root, 'expiring').length).to.equal(50);
    expect(
      section(root, 'expiring')?.querySelector('[data-expiring-more]')
    ).to.equal(null);
  });

  it('should say when no account is locked and no password expires soon', async () => {
    const { root } = await overview({ accounts: [locked[2]], users: [] });
    expect(section(root, 'locked')?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (0)'
    );
    expect(
      section(root, 'locked')?.querySelector('[data-locked-empty]')?.textContent
    ).to.equal('No account is locked');
    expect(
      section(root, 'expiring')?.querySelector('[data-expiring-empty]')
        ?.textContent
    ).to.equal('No password expires in the next 14 days');
  });

  it('should say a list could not be read, in its section alone', async () => {
    const { root } = await overview({ accounts: 503 });
    expect(
      section(root, 'locked')?.querySelector('[data-locked-failed]')
        ?.textContent
    ).to.equal('The locked accounts could not be read.');
    expect(section(root, 'locked')?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts'
    );
    expect(rows(root, 'expiring').length).to.equal(3);
    expect(root.querySelector('[data-toast].dc-toast-error')).to.satisfy(
      (element: HTMLElement | null) => !element || element.hidden
    );
  });

  it('should show both to a local administrator and to a helpdesk', async () => {
    for (const scope of ['eric.dubois', 'henry'] as const) {
      const { root, asked, unmount } = await overview({
        scope,
        policies: false,
      });
      expect(section(root, 'locked'), scope).to.not.equal(null);
      expect(section(root, 'expiring'), scope).to.not.equal(null);
      expect(asked.sort(), scope).to.deep.equal(['expiring', 'locked']);
      unmount();
    }
  });

  it('should warn whoever also only reads a branch that its accounts are listed too', async () => {
    const eric = JSON.parse(
      readFileSync(
        join(__dirname, '..', 'fixtures', 'scopes', 'eric.dubois.json'),
        'utf8'
      )
    ) as Scope;
    const note = (root: HTMLElement): string | undefined =>
      root.querySelector('[data-password-read-only]')?.textContent ?? undefined;
    const alone = await overview({ scope: eric, policies: false });
    expect(note(alone.root)).to.equal(undefined);
    alone.unmount();
    const { root } = await overview({
      scope: {
        ...eric,
        branches: [
          ...eric.branches,
          {
            ...eric.branches[0],
            dn: 'ou=Human Resources,ou=organization,dc=example,dc=com',
            write: false,
            role: 'reader',
          },
        ],
      },
      policies: false,
    });
    expect(note(root)).to.equal(
      'These lists also hold the accounts of the branches you only read: their cards offer neither Unlock nor Reset password.'
    );
  });

  it('should show neither to a reader, and ask for neither', async () => {
    const { root, asked } = await overview({
      scope: 'iris',
      policies: false,
    });
    await until(() => !!root.querySelector('[data-main] .dc-dashboard'));
    expect(section(root, 'locked')).to.equal(null);
    expect(section(root, 'expiring')).to.equal(null);
    expect(asked).to.deep.equal([]);
  });

  it('should show neither on a server that lists neither', async () => {
    const { root, asked } = await overview({
      answers: server => {
        // The recorded configuration, the two routes taken out.
        const config = JSON.parse(
          readFileSync(join(__dirname, '..', 'fixtures', 'config.json'), 'utf8')
        ) as {
          features: {
            ldapPasswordPolicy: { endpoints: Record<string, string> };
          };
        };
        delete config.features.ldapPasswordPolicy.endpoints.getLockedAccounts;
        delete config.features.ldapPasswordPolicy.endpoints.getExpiringSoon;
        server.get('/api/v1/config').reply(200, config);
      },
    });
    expect(root.querySelector('[data-main] .dc-dashboard')).to.not.equal(null);
    expect(section(root, 'locked')).to.equal(null);
    expect(section(root, 'expiring')).to.equal(null);
    expect(asked).to.deep.equal([]);
  });
});
