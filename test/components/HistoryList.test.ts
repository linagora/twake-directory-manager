/**
 * The records of the History in words (src/components/HistoryList.ts,
 * #419): each attribute's old and new values, a password said changed and
 * never shown, the CSV file, and the folded section of a card.
 */
import { expect } from 'chai';

import type { AuditRecord } from '../../src/api/audit';
import {
  describeRecord,
  type HistoryNaming,
  historyCsv,
  historyItems,
  HistorySection,
} from '../../src/components/HistoryList';
import { parseCsv } from '../../src/csv';
import { Translator } from '../../src/i18n';
import { render } from '../../src/shared/html';
import type { EntityDescriptor } from '../../src/types';
import { until } from '../support/act';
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
  entity('users', 'flat', users, {
    mobile: 'Mobile',
    userPassword: 'Password',
    twakeDepartmentLink: 'Department',
  }),
  entity('groups', 'group', groups, { member: 'Members' }),
  entity('organizations', 'organization', top, { description: 'About' }),
];

const naming = (language = 'en'): HistoryNaming => ({
  translator: new Translator(language),
  entities,
  pathOf: dn =>
    dn === sales ? 'Sales' : dn === engineering ? 'Engineering' : dn,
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
        },
      },
      naming()
    );
    expect(words.changes).to.deep.equal([
      'Department: Sales → Engineering',
      'Mobile: — → +33 2',
      // Unknown to the schema: named after the attribute
      'Description: old → —',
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
    expect(sampled.changes).to.deep.equal(['Members: added bob and 119 more']);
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
        operation: 'renamed' as AuditRecord['operation'],
        type: 'thing',
      },
      naming()
    );
    expect(odd.operation).to.equal('renamed');
    expect(odd.kind).to.equal('thing');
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

  describe('the section of a card', () => {
    /** A section drawn, its reads answered by the pages given in order. */
    const section = (
      pages: { records: AuditRecord[]; cursor?: string }[] | Error
    ): { container: HTMLElement; asked: (string | undefined)[] } => {
      const asked: (string | undefined)[] = [];
      const container = page();
      const history = new HistorySection({
        naming: naming(),
        load: cursor => {
          asked.push(cursor);
          if (pages instanceof Error) return Promise.reject(pages);
          return Promise.resolve(pages.shift() ?? { records: [] });
        },
        failure: err => `Failed: ${(err as Error).message}`,
      });
      render(container, history.markup());
      history.bind(container);
      return { container, asked };
    };
    const fold = (container: HTMLElement): HTMLDetailsElement =>
      container.querySelector('[data-history]') as HTMLDetailsElement;
    const body = (container: HTMLElement): string =>
      container.querySelector('[data-history-body]')?.textContent ?? '';

    it('should read nothing until opened, then show more on demand', async () => {
      const { container, asked } = section([
        { records: [changed], cursor: '41' },
        { records: [{ ...changed, operation: 'created' }] },
      ]);
      expect(fold(container).open).to.equal(false);
      expect(container.querySelector('summary')?.textContent).to.equal(
        'History'
      );
      expect(asked).to.deep.equal([]);
      fold(container).open = true;
      await until(
        () => container.querySelectorAll('[data-history-record]').length === 1
      );
      expect(asked).to.deep.equal([undefined]);
      expect(body(container)).to.include(
        'Mobile: +33 1 00 00 00 01 → +33 1 00 00 00 02'
      );
      // Closed and opened again, it reads nothing more
      fold(container).open = false;
      fold(container).open = true;
      expect(asked).to.have.length(1);
      (
        container.querySelector('[data-history-more]') as HTMLButtonElement
      ).click();
      await until(
        () => container.querySelectorAll('[data-history-record]').length === 2
      );
      expect(asked).to.deep.equal([undefined, '41']);
      expect(container.querySelector('[data-history-more]')).to.equal(null);
    });

    it('should say when nothing is recorded, and why a read failed', async () => {
      const empty = section([{ records: [] }]);
      fold(empty.container).open = true;
      await until(() => body(empty.container).includes('No change'));
      expect(body(empty.container)).to.equal(
        'No change recorded for this entry.'
      );
      const failed = section(new Error('refused'));
      fold(failed.container).open = true;
      await until(() => body(failed.container).includes('Failed'));
      expect(body(failed.container)).to.equal('Failed: refused');
      expect(failed.container.querySelector('.dc-error-block')).to.not.equal(
        null
      );
    });
  });
});
