/**
 * The Administrators page, mounted: who holds a role on which organization,
 * the account state of each, the filter, the order and the export, and the
 * groups delegating their members (src/views/administrators.ts, #413).
 */
import { expect } from 'chai';
import type nock from 'nock';

import {
  administratorRows,
  sortAdministrators,
} from '../../src/views/administrators';
import type { Holder } from '../../src/console/holders';
import type { Entry } from '../../src/types';
import { click, type, until } from '../support/act';

/** Type into the page's filter, as the reader does. */
const filter = (root: HTMLElement, text: string): void =>
  type(root.querySelector<HTMLInputElement>('[data-main] [data-filter]'), text);

/** Choose a role in the page's select. */
const chooseRole = (root: HTMLElement, role: string): void => {
  const select = root.querySelector<HTMLSelectElement>(
    '[data-main] [data-filter-role]'
  );
  if (!select) throw new Error('no role select');
  select.value = role;
  select.dispatchEvent(new Event('change', { bubbles: true }));
};
import { mountConsole, type Mounted } from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const engineering = `ou=Engineering,${top}`;
const humanResources = `ou=Human Resources,${top}`;
const users = 'ou=users,dc=example,dc=com';
const admin = `uid=admin,${users}`;
const sophie = `uid=sophie.martin,${users}`;
const henry = `uid=henry,${users}`;
const iris = `uid=iris,${users}`;
const allStaff = 'cn=all-staff,ou=groups,dc=example,dc=com';
const status = (state: string): string =>
  `cn=${state},ou=twakeAccountStatus,ou=nomenclature,dc=example,dc=com`;

/** What the server answers the global administrator of the QA stack. */
const answer = {
  organizations: [
    {
      dn: humanResources,
      name: 'Human Resources',
      path: 'Human Resources',
      admins: [],
      helpdesk: [henry],
      readers: [iris],
    },
    {
      dn: top,
      name: 'organization',
      path: 'organization',
      admins: [admin],
      helpdesk: [],
      readers: [],
    },
    {
      dn: sales,
      name: 'Sales',
      path: 'Sales',
      admins: [sophie],
      helpdesk: [],
      // Named a reader here, an administrator above
      readers: [admin],
    },
  ],
  groups: [{ dn: allStaff, organizations: [sales, engineering] }],
  truncated: false,
};

/** The accounts, as their list answers them by `ids=`. */
const accounts: Entry[] = [
  {
    dn: admin,
    uid: 'admin',
    displayName: 'Ada Admin',
    mail: 'admin@example.com',
    twakeAccountStatus: status('active'),
  },
  {
    dn: sophie,
    uid: 'sophie.martin',
    displayName: 'Sophie Martin',
    mail: 'sophie.martin@example.com',
    twakeAccountStatus: status('active'),
  },
  {
    dn: henry,
    uid: 'henry',
    displayName: 'Henry Baptiste',
    mail: 'henry@example.com',
    twakeAccountStatus: status('disabled'),
  },
  {
    dn: iris,
    uid: 'iris',
    displayName: 'Iris Novak',
    mail: 'iris@example.com',
    twakeAccountStatus: status('active'),
  },
];

/** The identifiers a users list by `ids=` names, none for another call. */
const idsOf = (uri: string): string[] | undefined => {
  const { pathname, searchParams } = new URL(uri, 'http://server');
  const ids = searchParams.get('ids');
  return pathname === '/api/v1/ldap/users' && ids !== null
    ? ids.split(',')
    : undefined;
};

/** Answer the users list by `ids=` with the accounts it names. */
const answerAccounts = (server: nock.Scope): void => {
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

/** The page mounted, the server answering this. */
const page = async (
  delegations: unknown = answer,
  scope: 'admin' | 'henry' = 'admin'
): Promise<Mounted> => {
  const mounted = await mountConsole({
    hash: 'administrators',
    scope,
    answers: server => {
      server
        .get('/api/v1/authz/delegations')
        .query({ limit: '1000' })
        .reply(200, delegations as Record<string, unknown>);
      answerAccounts(server);
    },
  });
  await until(() => {
    const list = mounted.root.querySelector('[data-main] [data-list]');
    return !!list && !(list.textContent ?? '').includes('Loading');
  });
  return mounted;
};

/** The table's rows, each as the texts of its cells. */
const rows = (root: HTMLElement): string[][] =>
  Array.from(root.querySelectorAll('[data-main] [data-table] tbody tr')).map(
    row =>
      Array.from(row.querySelectorAll('td')).map(
        cell => cell.textContent?.replace(/\s+/g, ' ').trim() ?? ''
      )
  );

/** The labels of the navigation. */
const navigation = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll('.dc-nav-item .dc-nav-label')).map(
    label => label.textContent ?? ''
  );

describe('views/administrators', () => {
  it('should not be offered to an account holding no branch, nor read', async () => {
    const { root, calls } = await mountConsole({
      hash: 'administrators',
      scope: 'alice',
    });
    expect(navigation(root)).to.not.include('Administrators');
    expect(calls.filter(call => call.startsWith('delegations('))).to.deep.equal(
      []
    );
  });

  it('should not be offered by a server that restricts nothing', async () => {
    const { root } = await mountConsole({
      hash: 'administrators',
      scope: null,
    });
    expect(navigation(root)).to.not.include('Administrators');
    expect(root.querySelector('[data-main] h1')?.textContent).to.not.equal(
      'Administrators'
    );
  });

  it('should list who holds a role on which organization, in one request, by organization', async () => {
    // The console titles a page after the one it was mounted in
    document.title = 'Twake Directory Manager';
    const { root, calls } = await page();
    expect(navigation(root)).to.include('Administrators');
    expect(root.querySelector('[data-main] h1')?.textContent).to.equal(
      'Administrators'
    );
    expect(document.title).to.equal('Administrators — Twake Directory Manager');
    expect(calls.filter(call => call.startsWith('delegations('))).to.deep.equal(
      ['delegations()']
    );
    expect(rows(root)).to.deep.equal([
      [
        'Henry Baptiste Account not activehenry@example.com',
        'Helpdesk',
        'Human Resources',
        'Disabled',
      ],
      ['Iris Novakiris@example.com', 'Reader', 'Human Resources', 'Active'],
      ['Ada Adminadmin@example.com', 'Administrator', 'organization', 'Active'],
      // The strongest role along the chain, the one named here said too
      [
        'Ada Adminadmin@example.com',
        'Administrator (named Reader here)',
        'Sales',
        'Active',
      ],
      [
        'Sophie Martinsophie.martin@example.com',
        'Administrator',
        'Sales',
        'Active',
      ],
    ]);
    // Each name leads to the account's card
    expect(
      root
        .querySelector(`[data-administrator="${sophie}"] a`)
        ?.getAttribute('href')
    ).to.equal('#/users/sophie.martin');
    expect(
      root.querySelector('[data-export-administrators]')?.textContent
    ).to.equal('Export (5)');
  });

  it('should list the groups delegating their members, and to which organizations', async () => {
    const { root } = await page();
    expect(
      root.querySelector('#dc-delegated-groups-title')?.textContent
    ).to.equal('Delegated groups');
    const row = root.querySelector(`[data-delegated-group="${allStaff}"]`);
    expect(row?.querySelector('a')?.getAttribute('href')).to.equal(
      '#/groups/all-staff'
    );
    expect(row?.querySelectorAll('td')[1]?.textContent).to.equal(
      'Sales, Engineering'
    );
  });

  it('should filter by text and by role, and sort by a column clicked', async () => {
    const { root } = await page();
    filter(root, 'sales');
    expect(rows(root).map(row => row[0])).to.deep.equal([
      'Ada Adminadmin@example.com',
      'Sophie Martinsophie.martin@example.com',
    ]);
    expect(
      root.querySelector('[data-export-administrators]')?.textContent
    ).to.equal('Export (2)');
    filter(root, '');
    chooseRole(root, 'readers');
    expect(rows(root).map(row => row[0])).to.deep.equal([
      'Iris Novakiris@example.com',
    ]);
    chooseRole(root, '');
    click(root, '[data-main] [data-sort="name"]');
    expect(rows(root).map(row => row[0].split(' ')[0])).to.deep.equal([
      'Ada',
      'Ada',
      'Henry',
      'Iris',
      'Sophie',
    ]);
    expect(
      root.querySelector('[data-main] th[aria-sort]')?.textContent?.trim()
    ).to.equal('Name');
    click(root, '[data-main] [data-sort="name"]');
    expect(rows(root)[0][0]).to.match(/^Sophie/);
    expect(
      root.querySelector('[data-main] th[aria-sort]')?.getAttribute('aria-sort')
    ).to.equal('descending');
  });

  it('should export the rows shown as a CSV file', async () => {
    const { root } = await page();
    const saved: Blob[] = [];
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob): string => {
      saved.push(blob);
      return 'blob:administrators';
    };
    URL.revokeObjectURL = (): void => undefined;
    const clicked = HTMLAnchorElement.prototype.click;
    let name = '';
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      name = this.download;
    };
    try {
      filter(root, 'iris');
      click(root, '[data-main] [data-export-administrators]');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = clicked;
    }
    expect(name).to.match(/^Administrators-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(saved).to.have.length(1);
    const text = (await saved[0].text()).replace(/^\uFEFF/, '');
    expect(text.split(/\r\n/).filter(Boolean)).to.deep.equal([
      'Name,Identifier,Email,Role,Organization,State',
      'Iris Novak,iris,iris@example.com,Reader,Human Resources,Active',
    ]);
  });

  it('should say an account it could not read as of unknown state, without a link', async () => {
    const ghost = `uid=ghost,${users}`;
    const { root } = await page({
      organizations: [
        {
          dn: sales,
          path: 'Sales',
          admins: [ghost],
          helpdesk: [],
          readers: [],
        },
      ],
      groups: [],
      truncated: false,
    });
    expect(rows(root)).to.deep.equal([
      ['ghost', 'Administrator', 'Sales', 'Unknown'],
    ]);
    expect(root.querySelector(`[data-administrator="${ghost}"] a`)).to.equal(
      null
    );
  });

  it('should say which list the server cut short', async () => {
    const cut = await page({ ...answer, truncated: true });
    // Fewer organizations and groups than the limit: the organizations are
    // the ones said, the directory having ended the read
    expect(
      cut.root.querySelector('[data-main] [data-list]')?.textContent
    ).to.include('Only the first 1,000 organizations naming someone');
    expect(
      cut.root.querySelector('[data-delegated-groups]')?.textContent
    ).to.not.include('delegated groups are listed');
    cut.unmount();
  });

  it('should say when no one holds a role, and a refusal in words', async () => {
    const empty = await page({
      organizations: [],
      groups: [],
      truncated: false,
    });
    expect(
      empty.root.querySelector('[data-main] [data-list]')?.textContent
    ).to.include('No one holds a role');
    expect(empty.root.querySelector('#dc-delegated-groups-title')).to.equal(
      null
    );
    empty.unmount();

    const { root } = await mountConsole({
      hash: 'administrators',
      scope: 'henry',
      answers: server => {
        server
          .get('/api/v1/authz/delegations')
          .query(true)
          .reply(500, { error: 'Internal error' });
      },
    });
    await until(
      () => !!root.querySelector('[data-main] [data-list] .dc-error-block')
    );
  });

  describe('the rows', () => {
    const named = (dn: string, name: string): Holder => ({
      dn,
      id: name,
      name,
      email: '',
      status: '',
      inactive: false,
    });
    const holders = new Map(
      [named(admin, 'Ada'), named(sophie, 'Sophie')].map(holder => [
        holder.dn,
        holder,
      ])
    );

    it('should rule each role by the strongest one held on an organization above', () => {
      const built = administratorRows(
        {
          organizations: [
            { dn: top, admins: [], helpdesk: [sophie], readers: [] },
            { dn: sales, admins: [], helpdesk: [], readers: [sophie, admin] },
          ],
          groups: [],
          enclosing: false,
          truncated: false,
        },
        holders,
        organization => organization.dn
      );
      expect(
        built.map(row => [
          row.holder.name,
          row.organization,
          row.named,
          row.role,
        ])
      ).to.deep.equal([
        ['Sophie', top, 'helpdesk', 'helpdesk'],
        ['Sophie', sales, 'readers', 'helpdesk'],
        ['Ada', sales, 'readers', 'readers'],
      ]);
      // By role, the strongest first, then by name
      expect(
        sortAdministrators(built, { column: 'role' }, 'en').map(
          row => row.holder.name
        )
      ).to.deep.equal(['Sophie', 'Sophie', 'Ada']);
      expect(
        sortAdministrators(
          built,
          { column: 'role', descending: true },
          'en'
        ).map(row => row.holder.name)
      ).to.deep.equal(['Ada', 'Sophie', 'Sophie']);
    });
  });
});
