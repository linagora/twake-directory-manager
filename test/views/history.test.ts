/**
 * The History page and the History of a card, mounted (src/views/history.ts,
 * src/console/history.ts, #419): offered by a server that serves it to
 * whoever it scopes, the records newest first, filtered, paged and exported.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';

import type { AuditFeature, AuditRecord } from '../../src/api/audit';
import type { RuleGroupsFeature } from '../../src/api/ruleGroups';
import type { Entry } from '../../src/types';
import { dayBound, HISTORY_LIMITS } from '../../src/views/history';
import { click, until } from '../support/act';
import {
  mountConsole,
  settled,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const FIXTURES = join(__dirname, '..', 'fixtures');
const alice = (
  JSON.parse(
    readFileSync(join(FIXTURES, 'contract/users-alice.json'), 'utf8')
  ) as { body: Entry }
).body;

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const aliceDn = 'uid=alice,ou=users,dc=example,dc=com';

/** What a server storing the records says of its History. */
const feature: AuditFeature = {
  enabled: true,
  history: true,
  retentionDays: 365,
  endpoints: { history: '/api/v1/audit' },
};

const changed: AuditRecord = {
  time: '2026-12-12T10:00:00.000Z',
  actor: 'sophie.martin',
  dn: aliceDn,
  type: 'account',
  operation: 'changed',
  org: sales,
  deltas: {
    mobile: { removed: ['+33 1 00 00 00 01'], added: ['+33 1 00 00 00 02'] },
    userPassword: { changed: true },
  },
};

type Answer = [number, unknown];

/**
 * A console mounted on a server serving the History, which answers its
 * reads with the answers given, in order; the last one again once they run
 * out. `asked` holds the queries, decoded.
 */
async function mount(
  answers: Answer[],
  options: MountOptions = {}
): Promise<Mounted & { asked: URLSearchParams[] }> {
  const asked: URLSearchParams[] = [];
  const mounted = await mountConsole({
    hash: 'history',
    audit: feature,
    ...options,
    answers: server => {
      server
        .get(uri => uri.startsWith('/api/v1/audit'))
        .reply(uri => {
          asked.push(new URL(uri, 'http://server.test').searchParams);
          return (answers.length > 1 ? answers.shift() : answers[0]) as Answer;
        });
      options.answers?.(server);
    },
  });
  await settled(mounted.root);
  return { ...mounted, asked };
}

/** The labels of the navigation. */
const navigation = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll('.dc-nav-item .dc-nav-label')).map(
    label => label.textContent ?? ''
  );

/** The records listed, each by its heading. */
const listed = (root: HTMLElement): string[] =>
  Array.from(
    root.querySelectorAll('[data-main] [data-history-record] .dc-history-head')
  ).map(head => head.textContent ?? '');

/** What the list says in place of records. */
const said = (root: HTMLElement): string =>
  root.querySelector('[data-main] [data-list] .dc-empty')?.textContent ?? '';

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** A field of the filters. */
const field = (root: HTMLElement, name: string): HTMLInputElement =>
  root.querySelector(
    `[data-history-filters] [name="${name}"]`
  ) as HTMLInputElement;

/** What a click on Export CSV hands the browser, once it has. */
async function exported(root: HTMLElement): Promise<string> {
  const create = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  const anchor = HTMLAnchorElement.prototype.click;
  let blob: Blob | undefined;
  URL.createObjectURL = (made: Blob): string => {
    blob = made;
    return 'blob:stub';
  };
  URL.revokeObjectURL = () => undefined;
  HTMLAnchorElement.prototype.click = () => undefined;
  try {
    click(root, '[data-history-export]');
    await until(() => blob !== undefined);
  } finally {
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    HTMLAnchorElement.prototype.click = anchor;
  }
  return (await blob?.text()) ?? '';
}

describe('views/history', () => {
  it('should not be offered by a server that serves no History', async () => {
    for (const audit of [undefined, { ...feature, history: false }]) {
      const { root, unmount } = await mountConsole({ hash: 'history', audit });
      expect(navigation(root)).to.not.include('History');
      expect(root.querySelector('[data-main] h1')?.textContent).to.not.equal(
        'History'
      );
      unmount();
    }
  });

  it('should not be offered to an account placed nowhere, whom the server refuses', async () => {
    const { root } = await mountConsole({
      hash: 'history',
      scope: 'alice',
      audit: feature,
    });
    expect(navigation(root)).to.not.include('History');
  });

  it('should be offered to a local administrator and a reader, the server scoping what they read', async () => {
    for (const scope of ['eric.dubois', 'iris'] as const) {
      const { root, asked, unmount } = await mount([[200, { entries: [] }]], {
        scope,
      });
      expect(navigation(root), scope).to.include('History');
      expect(root.querySelector('[data-main] h1')?.textContent).to.equal(
        'History'
      );
      // Nothing but the page asked for: the scope is the server's
      expect(Object.fromEntries(asked[0])).to.deep.equal({ limit: '50' });
      expect(said(root)).to.equal(
        'No change recorded in the branches you read.'
      );
      unmount();
    }
  });

  it('should list the records newest first, with old and new values and no password', async () => {
    const { root } = await mount([
      [
        200,
        {
          entries: [
            changed,
            { ...changed, operation: 'deleted', deltas: {}, actor: undefined },
          ],
        },
      ],
    ]);
    expect(
      root
        .querySelector('[data-nav="history"]')
        ?.classList.contains('dc-active')
    ).to.equal(true);
    expect(root.querySelector('.dc-view-notice')?.textContent).to.equal(
      'The changes made to the directory, newest first, in the branches you read. Records are kept 365 days.'
    );
    expect(listed(root)).to.deep.equal([
      'Changed alice (Account)',
      'Deleted alice (Account)',
    ]);
    const first = root.querySelector('[data-main] [data-history-record]');
    expect(first?.querySelector('a')?.getAttribute('href')).to.equal(
      '#/users/alice'
    );
    expect(
      Array.from(first?.querySelectorAll('.dc-history-changes li') ?? []).map(
        line => line.textContent
      )
    ).to.deep.equal([
      'Mobile: +33 1 00 00 00 01 → +33 1 00 00 00 02',
      'Password: changed (the value is not recorded)',
    ]);
    expect(first?.querySelector('.dc-history-meta')?.textContent).to.include(
      'sophie.martin · Sales'
    );
    expect(
      root
        .querySelectorAll('[data-main] [data-history-record]')[1]
        .querySelector('.dc-history-meta')?.textContent
    ).to.include('Automatic');
    // The organization filter waits for organizations to offer
    expect(
      root.querySelector<HTMLElement>('[data-history-org]')?.hidden
    ).to.equal(true);
  });

  it('should leave out what the console hides, and say a rule as the card does (#453)', async () => {
    const attribute = 'twakeMembershipRule';
    const ruleGroups: RuleGroupsFeature = {
      enabled: true,
      attribute,
      accounts: 'users',
      fields: {
        organization: { attribute: 'twakeDepartmentLink' },
        state: { attribute: 'twakeAccountStatus', states: ['enabled'] },
      },
      endpoints: { preview: '/api/v1/ldap/groups/rule-preview' },
    };
    const rule =
      `{"match":"all","conditions":[{"field":"organization","value":"${sales}",` +
      `"subOrganizations":true},{"field":"state","value":"enabled"}]}`;
    const group = 'cn=sales-active,ou=groups,dc=example,dc=com';
    const records: AuditRecord[] = [
      {
        ...changed,
        dn: group,
        type: 'group',
        // As the directory spells it, whatever the configuration's case
        deltas: {
          TwakeMembershipRule: { removed: [rule], added: ['{"match":'] },
        },
      },
      {
        ...changed,
        operation: 'created',
        dn: group,
        type: 'group',
        deltas: {
          cn: { added: ['sales-active'] },
          [attribute]: { added: [rule] },
        },
      },
      // The config's DM_CONSOLE_HIDDEN_ATTRIBUTES hides these two
      { ...changed, deltas: { twakeDeliveryMode: { added: ['normal'] } } },
      {
        ...changed,
        operation: 'created',
        deltas: {
          mobile: { added: ['+33 1 00 00 00 02'] },
          twakeOtherMailbox: { added: ['alice@other.example.com'] },
        },
      },
    ];
    const { root } = await mount([[200, { entries: records }]], {
      ruleGroups,
    });
    const said =
      'Members from a rule: Department is Sales, sub-organizations included; Status is Active';
    const items = Array.from(
      root.querySelectorAll('[data-main] [data-history-record]')
    );
    expect(
      items.map(item =>
        Array.from(item.querySelectorAll('.dc-history-changes li')).map(
          line => line.textContent
        )
      )
    ).to.deep.equal([
      [`Membership: ${said} → Members from a rule the console cannot read.`],
      ['Name: — → sales-active', `Membership: — → ${said}`],
      [],
      ['Mobile: — → +33 1 00 00 00 02'],
    ]);
    // A record left with no line still says what was done to which entry
    expect(listed(root)[2]).to.equal('Changed alice (Account)');
    const file = await exported(root);
    expect(file).to.include(`Membership: — → ${said}`);
    expect(file).to.not.include('twakeMembershipRule');
    expect(file).to.not.include('"match"');
    expect(file).to.not.match(/delivery|other\.example/i);
  });

  it('should ask with the filters chosen, and clear them', async () => {
    const { root, asked } = await mount([
      [200, { entries: [changed] }],
      [200, { entries: [] }],
      [200, { entries: [changed] }],
    ]);
    // The server's move is a rename too (#464)
    const operations = field(root, 'operation') as unknown as HTMLSelectElement;
    expect(
      Array.from(operations.options).find(option => option.value === 'moved')
        ?.textContent
    ).to.equal('Moved or renamed');
    field(root, 'actor').value = ' sophie.martin ';
    field(root, 'operation').value = 'changed';
    field(root, 'type').value = 'account';
    field(root, 'from').value = '2026-12-01';
    field(root, 'to').value = '2026-12-12';
    root
      .querySelector('[data-history-filters]')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await until(() => said(root) !== '' && !said(root).startsWith('Loading'));
    expect(Object.fromEntries(asked[1])).to.deep.equal({
      actor: 'sophie.martin',
      operation: 'changed',
      type: 'account',
      from: dayBound('2026-12-01', false),
      to: dayBound('2026-12-12', true),
      limit: '50',
    });
    expect(said(root)).to.equal('No change matches these filters.');
    root
      .querySelector('[data-history-filters]')
      ?.dispatchEvent(new Event('reset'));
    await until(() => listed(root).length === 1);
    expect(Object.fromEntries(asked[2])).to.deep.equal({ limit: '50' });
  });

  it('should take a whole day for the upper bound, in the reader’s time zone', () => {
    const from = new Date(dayBound('2026-12-12', false) as string);
    const to = new Date(dayBound('2026-12-12', true) as string);
    expect([from.getHours(), from.getMinutes(), from.getDate()]).to.deep.equal([
      0, 0, 12,
    ]);
    expect([to.getHours(), to.getMinutes(), to.getDate()]).to.deep.equal([
      23, 59, 12,
    ]);
    expect(dayBound('', true)).to.equal(undefined);
    expect(dayBound('12/12/2026', false)).to.equal(undefined);
  });

  it('should read the next records on Show more', async () => {
    const { root, asked } = await mount([
      [200, { entries: [changed], cursor: '41' }],
      [200, { entries: [{ ...changed, operation: 'created' }] }],
    ]);
    expect(listed(root)).to.have.length(1);
    click(root, '[data-history-more]');
    await until(() => listed(root).length === 2);
    expect(asked[1].get('cursor')).to.equal('41');
    expect(listed(root)[1]).to.equal('Created alice (Account)');
    expect(root.querySelector('[data-history-more]')).to.equal(null);
  });

  it('should say a refusal plainly and any other failure as one', async () => {
    const refused = await mount([[403, { error: 'Forbidden' }]]);
    const refusal = refused.root.querySelector('[data-main] [data-list] p');
    expect(refusal?.classList.contains('dc-error-block')).to.equal(false);
    refused.unmount();
    const down = await mount([[503, { error: 'No scope' }]]);
    expect(
      down.root
        .querySelector('[data-main] [data-list] p')
        ?.classList.contains('dc-error-block')
    ).to.equal(true);
  });

  it('should export the records the filters keep as a CSV file', async () => {
    const { root, asked } = await mount([
      [200, { entries: [changed] }],
      [200, { entries: [changed] }],
    ]);
    const file = await exported(root);
    expect(asked[1].get('limit')).to.equal('1000');
    expect(file).to.include('Time (UTC),Changed by,Change');
    expect(file).to.include('2026-12-12T10:00:00.000Z,sophie.martin,Changed');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal('1 change exported');
    expect(
      root.querySelector<HTMLElement>('[data-history-notice]')?.hidden
    ).to.equal(true);
  });

  it('should say when the file holds the latest records only', async () => {
    const cap = HISTORY_LIMITS.export;
    HISTORY_LIMITS.export = 3;
    try {
      const { root, asked } = await mount([
        [200, { entries: [changed] }],
        [200, { entries: [changed, changed], cursor: '9' }],
      ]);
      await exported(root);
      // Asked for what the bound leaves, page after page
      expect(asked.slice(1).map(query => query.get('limit'))).to.deep.equal([
        '3',
        '1',
      ]);
      const notice = root.querySelector<HTMLElement>('[data-history-notice]');
      await until(() => notice?.hidden === false);
      expect(notice?.textContent).to.equal(
        'The file holds the latest 3 changes only: narrow the filters to export the others.'
      );
      const button = root.querySelector<HTMLButtonElement>(
        '[data-history-export]'
      );
      expect(button?.hasAttribute('aria-disabled')).to.equal(false);
      expect(button?.hasAttribute('aria-busy')).to.equal(false);
    } finally {
      HISTORY_LIMITS.export = cap;
    }
  });

  it('should offer the organizations read, and ask for one with those under it', async () => {
    const engineering = `ou=Engineering,${top}`;
    const { root, asked } = await mount(
      [
        [200, { entries: [changed] }],
        [200, { entries: [] }],
      ],
      {
        answers: server => {
          server.get('/api/v1/ldap/organizations/top').reply(200, {
            dn: top,
            ou: 'organization',
            objectClass: ['top', 'organizationalUnit', 'twakeDepartment'],
          });
          server
            .get(uri =>
              decodeURIComponent(uri).startsWith(
                `/api/v1/ldap/organizations/${top}/subnodes`
              )
            )
            .reply(200, [
              {
                dn: engineering,
                ou: 'Engineering',
                twakeDepartmentPath: 'Engineering',
                objectClass: ['top', 'organizationalUnit', 'twakeDepartment'],
              },
            ]);
          server
            .get(uri =>
              decodeURIComponent(uri).startsWith(
                `/api/v1/ldap/organizations/${engineering}/subnodes`
              )
            )
            .reply(200, []);
        },
      }
    );
    const label = root.querySelector<HTMLElement>('[data-history-org]');
    await until(() => label?.hidden === false);
    const select = field(root, 'org') as unknown as HTMLSelectElement;
    expect(Array.from(select.options).map(option => option.value)).to.include(
      engineering
    );
    select.value = engineering;
    root
      .querySelector('[data-history-filters]')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await until(() => said(root).startsWith('No change matches'));
    expect(asked[1].get('org')).to.equal(engineering);
    expect(asked[1].get('orgSubtree')).to.equal('true');
    expect(
      root.querySelector<HTMLElement>('[data-history-org-note]')?.hidden
    ).to.equal(true);
  });

  it('should say when the organizations could not be read', async () => {
    const { root } = await mount([[200, { entries: [] }]], {
      answers: server => {
        server
          .get('/api/v1/ldap/organizations/top')
          .reply(500, { error: 'down' });
      },
    });
    const note = root.querySelector<HTMLElement>('[data-history-org-note]');
    await until(() => note?.hidden === false);
    expect(note?.textContent).to.equal(
      'The organizations could not be read: the organization filter is not offered.'
    );
    expect(
      root.querySelector<HTMLElement>('[data-history-org]')?.hidden
    ).to.equal(true);
  });

  describe('on a card', () => {
    it('should show the History of the entry, folded, read when opened', async () => {
      const { root, asked } = await mount(
        [[200, { entries: [changed], cursor: '7' }]],
        { hash: 'users/alice', account: alice }
      );
      const fold = root.querySelector<HTMLDetailsElement>(
        '[data-main] [data-detail] [data-history]'
      );
      expect(fold).to.not.equal(null);
      expect(fold?.open).to.equal(false);
      expect(asked).to.deep.equal([]);
      (fold as HTMLDetailsElement).open = true;
      await until(
        () => !!fold?.querySelector('[data-history-record] .dc-history-head')
      );
      expect(Object.fromEntries(asked[0])).to.deep.equal({
        entry: aliceDn,
        limit: '20',
      });
      expect(
        fold?.querySelector('[data-history-record] .dc-history-head')
          ?.textContent
      ).to.equal('Changed');
      expect(fold?.textContent).to.include(
        'Mobile: +33 1 00 00 00 01 → +33 1 00 00 00 02'
      );
      expect(fold?.querySelector('[data-history-more]')).to.not.equal(null);
    });

    it('should say a History the server cannot follow as such, not as the entry gone', async () => {
      const { root } = await mount([[404, { error: 'Entry not found' }]], {
        hash: 'users/alice',
        account: alice,
      });
      const fold = root.querySelector<HTMLDetailsElement>('[data-history]');
      (fold as HTMLDetailsElement).open = true;
      await until(() => !!fold?.querySelector('.dc-error-block'));
      expect(fold?.querySelector('.dc-error-block')?.textContent).to.equal(
        'The server could not follow this entry’s History: it may have been moved or deleted meanwhile.'
      );
    });

    it('should leave it out of reference data', async () => {
      const { root } = await mount([[200, { entries: [] }]], {
        hash: 'positions/Administrator',
        answers: server => {
          server.get('/api/v1/ldap/positions/Administrator').reply(200, {
            dn: 'cn=Administrator,ou=positions,dc=example,dc=com',
            cn: 'Administrator',
          });
        },
      });
      await until(
        () => !!root.querySelector('[data-main] [data-detail] .dc-detail-title')
      );
      expect(root.querySelector('[data-history]')).to.equal(null);
    });

    it('should leave it out where the server serves no History', async () => {
      const { root } = await mountConsole({
        hash: 'users/alice',
        account: alice,
      });
      expect(root.querySelector('[data-main] [data-detail]')).to.not.equal(
        null
      );
      expect(root.querySelector('[data-history]')).to.equal(null);
    });
  });
});
