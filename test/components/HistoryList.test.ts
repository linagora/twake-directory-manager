/**
 * The records of the History in words (src/components/HistoryList.ts,
 * #419): each attribute's old and new values, a password said changed and
 * never shown, a value cut, what the directory holds kept as text, and the
 * CSV file, every line of a cell kept from being read as a formula.
 */
import { expect } from 'chai';

import type { AuditRecord } from '../../src/api/audit';
import {
  describeRecord,
  type HistoryNaming,
  historyCsv,
  historyItems,
} from '../../src/components/HistoryList';
import { parseCsv } from '../../src/csv';
import { Translator } from '../../src/i18n';
import { render } from '../../src/shared/html';
import type { EntityDescriptor } from '../../src/types';
import { page } from '../support/dom';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const engineering = `ou=Engineering,${top}`;
const users = 'ou=users,dc=example,dc=com';
const groups = 'ou=groups,dc=example,dc=com';
const alice = `uid=alice,${users}`;

const entity = (
  key: string,
  kind: EntityDescriptor['kind'],
  base: string,
  labels: Record<string, string>
): EntityDescriptor => ({
  key,
  pluralName: key,
  singularName: key,
  mainAttribute: kind === 'group' ? 'cn' : 'uid',
  base,
  endpoint: `/api/v1/ldap/${key}`,
  kind,
  schema: {
    attributes: Object.fromEntries(
      Object.entries(labels).map(([name, label]) => [
        name,
        { type: 'string', label: { en: label, fr: `${label} (fr)` } },
      ])
    ),
  },
});

const entities = [
  // Reference data, listed first: no password, so no account is named by it
  entity('positions', 'flat', 'ou=positions,dc=example,dc=com', {
    cn: 'Position name',
  }),
  {
    ...entity('users', 'flat', users, {
      cn: 'Common name',
      mobile: 'Mobile',
      userPassword: 'Password',
      twakeDepartmentLink: 'Department',
    }),
    password: 'userPassword',
  },
  entity('groups', 'group', groups, { member: 'Members' }),
  entity('organizations', 'organization', top, { description: 'About' }),
];

const naming = (language = 'en'): HistoryNaming => ({
  translator: new Translator(language),
  entities,
  pathOf: dn =>
    dn === sales ? 'Sales' : dn === engineering ? 'Engineering' : dn,
  organizationRoot: top,
  relationHref: dn =>
    dn.endsWith(users) ? `#/users/${dn.split(',')[0].slice(4)}` : undefined,
});

const changed: AuditRecord = {
  time: '2026-12-12T10:00:00.000Z',
  actor: 'sophie.martin',
  dn: alice,
  type: 'account',
  operation: 'changed',
  org: sales,
  deltas: {
    // As the directory spells it, whatever the schema's case
    Mobile: { removed: ['+33 1 00 00 00 01'], added: ['+33 1 00 00 00 02'] },
    userPassword: { changed: true },
  },
};

describe('HistoryList', () => {
  it('should say a change with its old and new values, and a password with none', () => {
    const words = describeRecord(changed, naming());
    expect(words).to.include({
      operation: 'Changed',
      kind: 'Account',
      name: 'alice',
      who: 'sophie.martin',
      where: 'Sales',
    });
    expect(words.changes).to.deep.equal([
      'Mobile: +33 1 00 00 00 01 → +33 1 00 00 00 02',
      'Password: changed (the value is not recorded)',
    ]);
    // In the reader's language, the schema's labels too
    expect(describeRecord(changed, naming('fr')).changes).to.deep.equal([
      'Mobile (fr) : +33 1 00 00 00 01 → +33 1 00 00 00 02',
      'Password (fr) : modifié (la valeur n’est pas enregistrée)',
    ]);
  });

  it('should name a pointer by its value, a value set or cleared with a dash', () => {
    const words = describeRecord(
      {
        ...changed,
        deltas: {
          twakeDepartmentLink: { removed: [sales], added: [engineering] },
          mobile: { added: ['+33 2'] },
          description: { removed: ['old'] },
          seeAlso: { added: [`uid=bob,${users}`] },
        },
      },
      naming()
    );
    expect(words.changes).to.deep.equal([
      'Department: Sales → Engineering',
      'Mobile: — → +33 2',
      // Unknown to the schema: named after the attribute
      'Description: old → —',
      // Another DN by its first value
      'See Also: — → bob',
    ]);
  });

  it('should list what a group gained and lost, and count what the server left out', () => {
    const member = (uid: string): string => `uid=${uid},${users}`;
    const words = describeRecord(
      {
        ...changed,
        dn: `cn=staff,${groups}`,
        type: 'group',
        deltas: {
          member: {
            added: [member('bob'), member('carol')],
            removed: [member('dave')],
          },
        },
      },
      naming()
    );
    expect(words.kind).to.equal('Group');
    expect(words.changes).to.deep.equal([
      'Members: added bob, carol; removed dave',
    ]);
    const sampled = describeRecord(
      {
        ...changed,
        dn: `cn=staff,${groups}`,
        type: 'group',
        deltas: {
          member: { added: [member('bob')], addedCount: 120, truncated: true },
        },
      },
      naming()
    );
    expect(sampled.changes).to.deep.equal(['Members: added bob (120 in all)']);
    const both = describeRecord(
      {
        ...changed,
        dn: `cn=staff,${groups}`,
        type: 'group',
        deltas: {
          member: {
            added: [member('bob')],
            addedCount: 120,
            removed: [member('carol')],
            removedCount: 5,
            truncated: true,
          },
        },
      },
      naming('fr')
    );
    expect(both.changes).to.deep.equal([
      'Members (fr) : ajout de bob (120 en tout); retrait de carol (5 en tout)',
    ]);
  });

  it('should leave the classes of a new entry out, and say who did nothing by hand', () => {
    const words = describeRecord(
      {
        time: '2026-12-12T10:00:00.000Z',
        dn: alice,
        type: 'account',
        operation: 'created',
        org: sales,
        deltas: {
          objectClass: { added: ['top', 'twakeAccount'] },
          mobile: { added: ['+33 3'] },
        },
      },
      naming()
    );
    expect(words.operation).to.equal('Created');
    expect(words.who).to.equal('Automatic');
    expect(words.changes).to.deep.equal(['Mobile: — → +33 3']);
  });

  it('should name the attributes of an entry under no base by its type (#465)', () => {
    const created = (dn: string, type: string): AuditRecord => ({
      time: '2026-12-12T10:00:00.000Z',
      dn,
      type,
      operation: 'created',
      deltas: { cn: { added: ['Tester'] }, member: { added: [alice] } },
    });
    // An applicative account, and a group deleted for good from the trash
    const app = describeRecord(
      created(
        'uid=alice@example.com,ou=appaccounts,dc=example,dc=com',
        'account'
      ),
      naming()
    );
    expect(app.changes).to.deep.equal([
      'Common name: — → Tester',
      'Member: — → alice',
    ]);
    const trashed = describeRecord(
      {
        ...created(`cn=staff,ou=slot,ou=trash,dc=example,dc=com`, 'group'),
        operation: 'purged',
      },
      naming()
    );
    expect(trashed.changes).to.deep.equal([
      'Cn: — → Tester',
      'Members: — → alice',
    ]);
    // A type the console does not know keeps the attributes' own names
    expect(
      describeRecord(
        created('cn=x,ou=elsewhere,dc=example,dc=com', 'thing'),
        naming()
      ).changes
    ).to.deep.equal(['Cn: — → Tester', 'Member: — → alice']);
  });

  it('should say where a move took an entry, and what the console does not know as the server says it', () => {
    const words = describeRecord(
      {
        ...changed,
        operation: 'moved',
        org: sales,
        orgTo: engineering,
        deltas: {},
      },
      naming()
    );
    expect(words.operation).to.equal('Moved');
    expect(words.where).to.equal('Sales → Engineering');
    const odd = describeRecord(
      {
        ...changed,
        operation: 'merged' as AuditRecord['operation'],
        type: 'thing',
      },
      naming()
    );
    expect(odd.operation).to.equal('merged');
    expect(odd.kind).to.equal('thing');
  });

  it('should say a move that only renamed its entry as a rename (#464)', () => {
    const bob = `uid=bob,${users}`;
    const move = (record: Partial<AuditRecord>, language = 'en'): string =>
      describeRecord(
        {
          ...changed,
          dn: bob,
          operation: 'moved',
          org: sales,
          deltas: { uid: { removed: ['alice'], added: ['bob'] } },
          ...record,
        },
        naming(language)
      ).operation;
    expect(move({})).to.equal('Renamed');
    expect(move({}, 'fr')).to.equal('Renommage');
    // The attribute naming the entry, whatever its case
    expect(
      move({ deltas: { UID: { removed: ['alice'], added: ['bob'] } } })
    ).to.equal('Renamed');
    // A new organization: a move, renamed or not
    expect(move({ orgTo: engineering })).to.equal('Moved');
    // No new name recorded: a move, as the server says
    expect(move({ deltas: {} })).to.equal('Moved');
    expect(
      move({ deltas: { mobile: { removed: ['+33 1'], added: ['+33 2'] } } })
    ).to.equal('Moved');
  });

  it('should link to an entry still there, and name an entry deleted', () => {
    const container = page();
    render(
      container,
      historyItems(
        [changed, { ...changed, operation: 'deleted', deltas: {} }],
        naming(),
        true
      )
    );
    const items = container.querySelectorAll('[data-history-record]');
    expect(items).to.have.length(2);
    expect(items[0].querySelector('a')?.getAttribute('href')).to.equal(
      '#/users/alice'
    );
    expect(items[0].querySelector('.dc-history-head')?.textContent).to.equal(
      'Changed alice (Account)'
    );
    expect(items[0].querySelectorAll('.dc-history-changes li')).to.have.length(
      2
    );
    expect(items[1].querySelector('a')).to.equal(null);
    expect(items[1].querySelector('.dc-history-head')?.textContent).to.equal(
      'Deleted alice (Account)'
    );
    expect(items[1].querySelector('.dc-history-changes')).to.equal(null);
    // On the entry's own card, the entry is not named again
    render(container, historyItems([changed], naming(), false));
    expect(container.querySelector('.dc-history-head')?.textContent).to.equal(
      'Changed'
    );
  });

  it('should write the records as a CSV file, the changes one a line', () => {
    const table = parseCsv(historyCsv([changed], naming()));
    expect(table.headers).to.deep.equal([
      'Time (UTC)',
      'Changed by',
      'Change',
      'Entry type',
      'Entry',
      'DN',
      'Organization',
      'Details',
    ]);
    expect(table.rows).to.deep.equal([
      [
        '2026-12-12T10:00:00.000Z',
        'sophie.martin',
        'Changed',
        'Account',
        'alice',
        alice,
        'Sales',
        'Mobile: +33 1 00 00 00 01 → +33 1 00 00 00 02\nPassword: changed (the value is not recorded)',
      ],
    ]);
  });

  it('should leave out what the console hides, and say a rule in words (#453)', () => {
    const hiding: HistoryNaming = {
      ...naming(),
      hides: name => name.toLowerCase() === 'mobile',
      ruleAttribute: 'twakeMembershipRule',
      ruleWords: raw => `the rule ${raw.length}`,
    };
    const rule = {
      ...changed,
      dn: `cn=staff,${groups}`,
      type: 'group',
      deltas: { twakemembershiprule: { removed: ['{}'], added: ['{"a":1}'] } },
    } satisfies AuditRecord;
    expect(describeRecord(rule, hiding).changes).to.deep.equal([
      'Membership: the rule 2 → the rule 7',
    ]);
    expect(describeRecord(changed, hiding).changes).to.deep.equal([
      'Password: changed (the value is not recorded)',
    ]);
    // A record left with no line still says what was done to which entry
    const container = page();
    const hidden = { ...changed, deltas: { mobile: changed.deltas?.Mobile } };
    render(container, historyItems([hidden], hiding, true));
    expect(container.querySelector('.dc-history-head')?.textContent).to.equal(
      'Changed alice (Account)'
    );
    expect(container.querySelector('.dc-history-changes')).to.equal(null);
    // And the file, as the list
    const table = parseCsv(historyCsv([rule, hidden], hiding));
    expect(table.rows.map(row => row[7])).to.deep.equal([
      'Membership: the rule 2 → the rule 7',
      '',
    ]);
  });

  it('should say a rule the server cut as too long to be recorded (#453)', () => {
    const cut = `{"all":[${'x'.repeat(1024)}`;
    const ruling: HistoryNaming = {
      ...naming(),
      ruleAttribute: 'twakeMembershipRule',
      ruleWords: raw => `the rule ${raw.length}`,
    };
    const words = describeRecord(
      {
        ...changed,
        dn: `cn=staff,${groups}`,
        type: 'group',
        deltas: {
          twakeMembershipRule: {
            removed: ['{}'],
            added: [cut],
            valueTruncated: true,
          },
        },
      },
      ruling
    );
    // The whole side is said as the card says it, the cut one as cut
    expect(words.changes).to.deep.equal([
      'Membership: the rule 2 → a rule too long to be recorded whole',
    ]);
  });

  it('should leave the server’s placeholder member out of a group’s members (#463)', () => {
    const placeholder = 'uid=fakeUser,ou=users,dc=example,dc=com';
    const bob = `uid=bob,${users}`;
    const group = (deltas: AuditRecord['deltas']): string[] =>
      describeRecord(
        {
          time: '2026-12-12T10:00:00.000Z',
          dn: `cn=staff,${groups}`,
          type: 'group',
          operation: 'changed',
          deltas,
        },
        { ...naming(), placeholder }
      ).changes;
    // A creation: the members the group was given, as the server spells them
    expect(
      group({
        member: { added: ['uid=FakeUser, ou=users,dc=example,dc=com', alice] },
      })
    ).to.deep.equal(['Members: — → alice']);
    // The last member removed, the placeholder put back: only the removal
    expect(
      group({ member: { removed: [alice], added: [placeholder] } })
    ).to.deep.equal(['Members: alice → —']);
    // The placeholder alone: no line, the other attributes kept
    expect(
      group({
        member: { removed: [placeholder] },
        description: { added: ['Staff'] },
      })
    ).to.deep.equal(['Description: — → Staff']);
    // A sample and its count: the placeholder taken off both
    expect(
      group({
        member: {
          added: [placeholder, alice, bob],
          addedCount: 6,
          truncated: true,
        },
      })
    ).to.deep.equal(['Members: added alice, bob (5 in all)']);
    // Another attribute naming it, or no placeholder known: kept
    expect(group({ owner: { added: [placeholder] } })).to.deep.equal([
      'Owner: — → fakeUser',
    ]);
    expect(
      describeRecord(
        {
          time: '2026-12-12T10:00:00.000Z',
          dn: `cn=staff,${groups}`,
          type: 'group',
          operation: 'changed',
          deltas: { member: { added: [placeholder] } },
        },
        naming()
      ).changes
    ).to.deep.equal(['Members: — → fakeUser']);
  });

  it('should mark a value the server cut', () => {
    const long = 'x'.repeat(1024);
    const words = describeRecord(
      {
        ...changed,
        deltas: {
          mobile: { removed: ['short'], added: [long], valueTruncated: true },
        },
      },
      naming()
    );
    expect(words.changes).to.deep.equal([`Mobile: short → ${long}…`]);
    // And in the file
    expect(
      historyCsv(
        [
          {
            ...changed,
            deltas: { mobile: { added: [long], valueTruncated: true } },
          },
        ],
        naming()
      )
    ).to.include(`${long}…`);
  });

  it('should write what the directory holds as text, never as markup', () => {
    const evil = '<img src=x onerror="window.pwned=1">';
    const container = page();
    render(
      container,
      historyItems(
        [
          {
            ...changed,
            actor: evil,
            dn: `uid=${evil},${users}`,
            org: `ou=${evil},${top}`,
            deltas: { mobile: { removed: [evil], added: ['+33'] } },
          },
        ],
        { ...naming(), pathOf: dn => dn },
        true
      )
    );
    expect(container.querySelector('img')).to.equal(null);
    expect(container.textContent).to.include(evil);
  });

  it('should keep every line of a cell from being read as a formula', () => {
    const table = parseCsv(
      historyCsv(
        [
          {
            ...changed,
            actor: '=HYPERLINK("http://evil.test")',
            dn: `uid=@evil,${users}`,
            deltas: {
              mobile: { added: ['+33'] },
              '=cmd': { added: ['x'] },
              // A value of several lines, one of them a formula
              description: { added: ['first\n=HYPERLINK("http://evil.test")'] },
            },
          },
        ],
        naming()
      )
    );
    const [, who, , , name, , , details] = table.rows[0];
    expect(who).to.equal('\'=HYPERLINK("http://evil.test")');
    expect(name).to.equal("'@evil");
    // Every line opening on `=` is guarded, not only the cell's first, which
    // opens on `Mobile` here: a guard on the whole cell guards nothing
    expect(details.split('\n')).to.deep.equal([
      'Mobile: — → +33',
      "'=cmd: — → x",
      'Description: — → first',
      '\'=HYPERLINK("http://evil.test")',
    ]);
  });
});
