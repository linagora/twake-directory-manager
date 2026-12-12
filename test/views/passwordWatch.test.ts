/**
 * The Overview's _Locked accounts_ and _Passwords expiring soon_ (#426),
 * mounted, as ldap-rest lists them: bounded by `limit`, each account's
 * organization named; each list with its count, a name leading to the card,
 * the organization, Unlock or Reset password on the rows the caller may act
 * on, the accounts they only read left out, an empty state, for the
 * administrators and the helpdesk of a branch and not for its readers
 * (src/views/dashboard.ts, src/components/passwordWatch.ts).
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
import { click, panelOf, until } from '../support/act';
import {
  mountConsole,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const users = 'ou=users,dc=example,dc=com';
const organization = 'ou=organization,dc=example,dc=com';
const engineering = `ou=Engineering,${organization}`;
const resources = `ou=Human Resources,${organization}`;

/**
 * As the server lists them, unsorted: Dave in Human Resources and Carol in
 * Engineering locked after failures, Grace in Engineering locked by a date a
 * tool wrote, which holds no failure.
 */
const locked: LockedAccount[] = [
  {
    dn: `uid=dave,${users}`,
    uid: 'dave',
    displayName: 'Dave Okafor',
    twakeDepartmentLink: resources,
    lockedAt: '2026-12-10T08:00:00.000Z',
    failureCount: 5,
  },
  {
    dn: `uid=carol,${users}`,
    uid: 'carol',
    displayName: 'Carol Nguyen',
    mail: 'carol@example.com',
    twakeDepartmentLink: engineering,
    lockedAt: '2026-12-11T09:15:00.000Z',
    failureCount: 5,
  },
  {
    dn: `uid=grace,${users}`,
    uid: 'grace',
    twakeDepartmentLink: engineering,
    lockedAt: '2026-12-01T00:00:00.000Z',
    failureCount: 0,
  },
];

/** As the server sorts them, by the instant: Erin in Engineering, Hugo and Bob in Human Resources. */
const expiring: ExpiringAccount[] = [
  {
    dn: `uid=erin,${users}`,
    uid: 'erin',
    displayName: 'Erin Walsh',
    mail: 'erin@example.com',
    twakeDepartmentLink: engineering,
    expiresAt: '2026-12-14T10:00:00.000Z',
    daysUntilExpiration: 2,
  },
  {
    dn: `uid=hugo,${users}`,
    uid: 'hugo',
    twakeDepartmentLink: resources,
    expiresAt: '2026-12-20T08:00:00.000Z',
    daysUntilExpiration: 8,
  },
  {
    dn: `uid=bob,${users}`,
    uid: 'bob',
    twakeDepartmentLink: resources,
    expiresAt: '2026-12-20T10:00:00.000Z',
    daysUntilExpiration: 8,
  },
];

/**
 * The Overview mounted, the server listing these, each list counting how
 * often it was asked, and the queries it was asked with.
 */
const overview = async (
  options: MountOptions & {
    accounts?: LockedAccount[] | number;
    users?: ExpiringAccount[] | number;
    truncated?: boolean;
  } = {}
): Promise<Mounted & { asked: string[]; queries: string[] }> => {
  const {
    accounts = locked,
    users: soon = expiring,
    truncated = false,
    ...rest
  } = options;
  const asked: string[] = [];
  const queries: string[] = [];
  const mounted = await mountConsole({
    scope: 'admin',
    ...rest,
    answers: (server: nock.Scope) => {
      rest.answers?.(server);
      server
        .get('/api/v1/password-policy/locked-accounts')
        .query(true)
        .reply(uri => {
          asked.push('locked');
          queries.push(uri.split('?')[1] ?? '');
          return typeof accounts === 'number'
            ? [accounts, { error: 'down' }]
            : [200, { accounts, truncated }];
        });
      server
        .get('/api/v1/password-policy/expiring-soon')
        .query(true)
        .reply(uri => {
          asked.push('expiring');
          queries.push(uri.split('?')[1] ?? '');
          return typeof soon === 'number'
            ? [soon, { error: 'down' }]
            : [200, { warningDays: 14, users: soon, truncated }];
        });
    },
  });
  await mounted.idle();
  return { ...mounted, asked, queries };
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

/** A table's headings. */
const headings = (root: HTMLElement, kind: 'locked' | 'expiring'): string[] =>
  Array.from(section(root, kind)?.querySelectorAll('thead th') ?? []).map(
    heading => heading.textContent?.trim() ?? ''
  );

const at = (iso: string): string => formatInstant(iso, 'en') ?? '';

/** A scope read from the fixtures. */
const scopeOf = (name: string): Scope =>
  JSON.parse(
    readFileSync(
      join(__dirname, '..', 'fixtures', 'scopes', `${name}.json`),
      'utf8'
    )
  ) as Scope;

describe('views/dashboard: locked accounts and passwords expiring soon (#426)', () => {
  it('should ask for 50 accounts at most, and list the locked ones latest first, each with its organization and Unlock', async () => {
    const { root, queries } = await overview();
    expect(queries).to.deep.equal(['limit=50', 'limit=50']);
    const shown = section(root, 'locked');
    expect(shown?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (3)'
    );
    expect(shown?.textContent).to.include(
      'Unlock an account from its row or its card.'
    );
    expect(headings(root, 'locked')).to.deep.equal([
      'Name',
      'Identifier',
      'Mail',
      'Organization',
      'Locked since',
      'Failed sign-ins',
      'Actions',
    ]);
    expect(rows(root, 'locked')).to.deep.equal([
      [
        'Carol Nguyen',
        'carol',
        'carol@example.com',
        'Engineering',
        at('2026-12-11T09:15:00.000Z'),
        '5',
        'Unlock',
      ],
      [
        'Dave Okafor',
        'dave',
        '',
        'Human Resources',
        at('2026-12-10T08:00:00.000Z'),
        '5',
        'Unlock',
      ],
      // Locked by a tool, which the card offers no Unlock on either
      [
        'grace',
        'grace',
        '',
        'Engineering',
        at('2026-12-01T00:00:00.000Z'),
        '0',
        '',
      ],
    ]);
    // Named by its heading, each name leading to the card
    expect(
      shown?.querySelector('table')?.getAttribute('aria-labelledby')
    ).to.equal(shown?.querySelector('h2')?.id);
    expect(
      Array.from(shown?.querySelectorAll('tbody a') ?? []).map(link =>
        link.getAttribute('href')
      )
    ).to.deep.equal(['#/users/carol', '#/users/dave', '#/users/grace']);
    expect(
      shown?.querySelector('[data-row-unlock]')?.getAttribute('aria-label')
    ).to.equal('Unlock Carol Nguyen');
    expect(shown?.querySelector('[data-locked-truncated]')).to.equal(null);
  });

  it('should list the passwords expiring within the server’s period, as it sorts them, each with Reset password', async () => {
    const { root } = await overview();
    const shown = section(root, 'expiring');
    expect(shown?.querySelector('h2')?.textContent).to.equal(
      'Passwords expiring soon (3)'
    );
    expect(shown?.textContent).to.include(
      'Within the next 14 days. Reset a password from the account’s row or its card.'
    );
    expect(rows(root, 'expiring')).to.deep.equal([
      [
        'Erin Walsh',
        'erin',
        'erin@example.com',
        'Engineering',
        at('2026-12-14T10:00:00.000Z'),
        'Reset password',
      ],
      // No display name: the identifier.
      [
        'hugo',
        'hugo',
        '',
        'Human Resources',
        at('2026-12-20T08:00:00.000Z'),
        'Reset password',
      ],
      [
        'bob',
        'bob',
        '',
        'Human Resources',
        at('2026-12-20T10:00:00.000Z'),
        'Reset password',
      ],
    ]);
    expect(
      shown?.querySelector('[data-row-reset]')?.getAttribute('aria-label')
    ).to.equal('Reset the password of Erin Walsh');
    // After Upcoming's place, before what the caller manages.
    const titles = Array.from(root.querySelectorAll('[data-main] h2')).map(
      heading => heading.textContent
    );
    expect(titles.indexOf('Locked accounts (3)')).to.be.lessThan(
      titles.indexOf('Passwords expiring soon (3)')
    );
    expect(titles.indexOf('Passwords expiring soon (3)')).to.be.lessThan(
      titles.indexOf('What you can manage')
    );
  });

  it('should show the whole list the server bounds, and count it as a floor when it says more matched', async () => {
    const many = Array.from({ length: 53 }, (_, index) => ({
      ...locked[1],
      dn: `uid=user${index},${users}`,
      uid: `user${index}`,
    }));
    const { root } = await overview({ accounts: many, truncated: true });
    expect(section(root, 'locked')?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (53+)'
    );
    // No cut of its own: the server's bound is the one
    expect(rows(root, 'locked').length).to.equal(53);
    expect(
      section(root, 'locked')?.querySelector('[data-locked-truncated]')
        ?.textContent
    ).to.equal('More accounts matched than were read: some may not be shown.');
    expect(
      section(root, 'expiring')?.querySelector('h2')?.textContent
    ).to.equal('Passwords expiring soon (3+)');
  });

  it('should say when no account is locked and no password expires soon', async () => {
    const { root } = await overview({ accounts: [], users: [] });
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

  it('should leave out the accounts a local administrator only reads', async () => {
    const eric = scopeOf('eric.dubois');
    const { root } = await overview({
      scope: {
        ...eric,
        branches: [
          ...eric.branches,
          {
            ...eric.branches[0],
            dn: resources,
            write: false,
            delete: false,
            role: 'reader',
          },
        ],
      },
      policies: false,
    });
    expect(section(root, 'locked')?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (2)'
    );
    expect(rows(root, 'locked').map(row => [row[0], row[6]])).to.deep.equal([
      ['Carol Nguyen', 'Unlock'],
      ['grace', ''],
    ]);
    expect(rows(root, 'expiring').map(row => row[0])).to.deep.equal([
      'Erin Walsh',
    ]);
  });

  it('should give the helpdesk of a branch its own accounts, each with its action', async () => {
    const { root } = await overview({ scope: 'henry', policies: false });
    expect(rows(root, 'locked').map(row => [row[0], row[6]])).to.deep.equal([
      ['Dave Okafor', 'Unlock'],
    ]);
    expect(rows(root, 'expiring').map(row => [row[0], row[5]])).to.deep.equal([
      ['hugo', 'Reset password'],
      ['bob', 'Reset password'],
    ]);
  });

  it('should leave out an account in no organization outside the caller’s branches', async () => {
    // Without the link, judged by its parent, which no branch holds
    const { root } = await overview({
      accounts: [{ ...locked[1], twakeDepartmentLink: undefined }],
      users: [],
    });
    expect(section(root, 'locked')?.querySelector('h2')?.textContent).to.equal(
      'Locked accounts (0)'
    );
  });

  it('should say more matched rather than that none did, when every account read is one the caller only reads', async () => {
    // Henry helps Human Resources: the accounts read are all Engineering's
    const { root } = await overview({
      scope: 'henry',
      policies: false,
      accounts: [locked[1], locked[2]],
      users: [expiring[0]],
      truncated: true,
    });
    for (const kind of ['locked', 'expiring'] as const) {
      const shown = section(root, kind);
      expect(shown?.querySelector('h2')?.textContent, kind).to.match(
        /\(0\+\)$/
      );
      expect(shown?.querySelector(`[data-${kind}-empty]`), kind).to.equal(null);
      expect(
        shown?.querySelector(`[data-${kind}-truncated]`)?.textContent,
        kind
      ).to.equal(
        'More accounts matched than were read: some may not be shown.'
      );
    }
  });

  /**
   * The Overview, the server lifting a lock on `unlock` and listing the
   * account no longer, each unlock asked kept in `unlocked`.
   */
  const unlocking = async (
    accounts: LockedAccount[] = [...locked]
  ): Promise<Mounted & { asked: string[]; unlocked: string[] }> => {
    const unlocked: string[] = [];
    const mounted = await overview({
      accounts,
      answers: server => {
        server.post(/\/unlock$/).reply(uri => {
          const path = decodeURIComponent(uri);
          unlocked.push(path);
          const gone = accounts.findIndex(account =>
            path.includes(`/${account.dn}/`)
          );
          if (gone >= 0) accounts.splice(gone, 1);
          return [200, { success: true }];
        });
      },
    });
    return { ...mounted, unlocked };
  };

  it('should unlock from the row as the card does, read the list again and put the focus on the next row', async () => {
    const { root, asked, idle, unlocked } = await unlocking();
    click(section(root, 'locked') as HTMLElement, '[data-row-unlock="0"]');
    // The list's routes go round the client's methods: waited for by what
    // they draw
    await until(() => rows(root, 'locked').length === 2);
    await idle();
    expect(unlocked).to.deep.equal([`/api/v1/users/uid=carol,${users}/unlock`]);
    expect(root.querySelector('[data-toast]')?.textContent).to.equal(
      'Carol Nguyen is unlocked and can sign in again.'
    );
    // The list alone read again, not the whole Overview
    expect(asked).to.deep.equal(['locked', 'expiring', 'locked']);
    expect(rows(root, 'locked').map(row => row[0])).to.deep.equal([
      'Dave Okafor',
      'grace',
    ]);
    expect(document.activeElement?.getAttribute('aria-label')).to.equal(
      'Unlock Dave Okafor'
    );
  });

  it('should put the focus on the list’s heading once the last account is unlocked', async () => {
    const { root, idle } = await unlocking([{ ...locked[1] }]);
    click(section(root, 'locked') as HTMLElement, '[data-row-unlock="0"]');
    await until(() => rows(root, 'locked').length === 0);
    await idle();
    expect(document.activeElement).to.equal(
      section(root, 'locked')?.querySelector('h2')
    );
    expect(document.activeElement?.textContent).to.equal('Locked accounts (0)');
  });

  it('should unlock once on a double click', async () => {
    const { root, idle, unlocked } = await unlocking();
    const button = section(root, 'locked')?.querySelector<HTMLElement>(
      '[data-row-unlock="0"]'
    );
    button?.click();
    button?.click();
    await until(() => rows(root, 'locked').length === 2);
    await idle();
    expect(unlocked.length).to.equal(1);
  });

  it('should reset from the row for the account named, then read the list again and put the focus on the next row', async () => {
    const soon = [...expiring];
    const { root, calls, asked, idle } = await overview({
      users: soon,
      answers: server => {
        server.post(/\/password$/).reply(() => {
          // Bob's new password no longer expires soon
          soon.splice(2, 1);
          return [200, { generated: false }];
        });
      },
    });
    click(section(root, 'expiring') as HTMLElement, '[data-row-reset="2"]');
    const { panel, title } = panelOf(root);
    expect(panel.hidden).to.equal(false);
    expect(title.textContent).to.equal('Reset password');
    // A second click on a row while the panel is open opens no other
    click(section(root, 'expiring') as HTMLElement, '[data-row-reset="0"]');
    expect(title.textContent).to.equal('Reset password');
    click(panelOf(root).body, 'button[type="submit"]');
    await until(() => rows(root, 'expiring').length === 2);
    await idle();
    expect(
      calls.filter(call => call.startsWith('resetPassword'))
    ).to.deep.equal(['resetPassword(users, bob, true)']);
    expect(panel.hidden).to.equal(true);
    // The list alone read again
    expect(asked).to.deep.equal(['locked', 'expiring', 'expiring']);
    expect(rows(root, 'expiring').map(row => row[0])).to.deep.equal([
      'Erin Walsh',
      'hugo',
    ]);
    expect(document.activeElement?.getAttribute('aria-label')).to.equal(
      'Reset the password of hugo'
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
