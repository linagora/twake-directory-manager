/**
 * The records of the History (#419) in words: what was done to which entry,
 * by whom, when and where, and each attribute's old and new values. Shared
 * by the History page, its CSV file and the History section of a card
 * (`HistoryFeed`).
 *
 * A record says what the server stored and nothing more: a password, or a
 * binary value, is said to have changed, its value never recorded. What the
 * console hides elsewhere it leaves out here too, save a group's membership
 * rule, said as the group's card says it (#453), and so the server's
 * placeholder member of a group (#463).
 *
 * @module twake-directory-manager/components/HistoryList
 */

import type { AuditDelta, AuditRecord } from '../api/audit';
import { unformula, writeCsv } from '../csv';
import {
  attributeLabel,
  comparableDn,
  formatInstant,
  isDnShaped,
  rdnValue,
  withinDn,
} from '../format';
import type { Translator } from '../i18n';
import { html, type SafeHtml } from '../shared/html';
import type { EntityDescriptor } from '../types';

/** What names the entries, the organizations and the attributes of a record. */
export interface HistoryNaming {
  translator: Translator;
  entities: EntityDescriptor[];
  /** An organization by its path */
  pathOf(dn: string): string;
  /** The top of the organization tree, under which a DN is named by its path */
  organizationRoot?: string;
  /** The address of an entry's card, none for one no page shows */
  relationHref?(dn: string): string | undefined;
  /** Whether the console hides an attribute: its changes are left out */
  hides?(name: string): boolean;
  /**
   * The member the server puts in a group left with none, which it leaves
   * out of every group it serves but records (#463): left out here too
   */
  placeholder?: string;
  /** The attribute holding a group's membership rule (#428) */
  ruleAttribute?: string;
  /** A membership rule as the group's card says it */
  ruleWords?: (raw: string) => string;
}

/** A record in words. */
export interface RecordWords {
  operation: string;
  kind: string;
  name: string;
  who: string;
  /** Its organization, and where a move took it */
  where: string;
  /** One line an attribute */
  changes: string[];
}

/** The operations whose entry is gone: no link leads to it. */
const GONE = new Set(['deleted', 'purged']);

/**
 * The length the server cuts a value at (`DEFAULT_MAX_VALUE_LENGTH` of
 * ldap-rest's audit): a value that long, in a delta saying a value was cut,
 * is said to go on.
 */
const VALUE_CAP = 1024;

/**
 * Values shown as read: an organization by its path (`Sales / France`),
 * another DN by its first value (`alice` for `uid=alice,…`), a value the
 * server cut followed by `…`.
 */
function shown(
  values: string[] | undefined,
  naming: HistoryNaming,
  cut = false
): string[] {
  const root = naming.organizationRoot;
  return (values ?? []).map(value => {
    const named = !isDnShaped(value)
      ? value
      : root && withinDn(value, root)
        ? naming.pathOf(value)
        : rdnValue(value);
    return cut && value.length >= VALUE_CAP ? `${named}…` : named;
  });
}

/**
 * The entity whose schema names a record's attributes: the one whose base
 * holds the entry, else the one its type names (#465). An applicative
 * account, or an entry deleted for good, keyed on its address in the trash,
 * lies under no entity's base, yet is an account or a group all the same: an
 * account is named as the accounts are, an entity holding a password.
 */
function entityOf(
  record: AuditRecord,
  entities: EntityDescriptor[]
): EntityDescriptor | undefined {
  if (record.type === 'organization')
    return entities.find(entity => entity.kind === 'organization');
  const holding = entities.find(
    entity =>
      entity.kind !== 'organization' &&
      !!entity.base &&
      withinDn(record.dn, entity.base)
  );
  if (holding) return holding;
  if (record.type === 'group')
    return entities.find(entity => entity.kind === 'group');
  if (record.type === 'account')
    return entities.find(entity => entity.kind === 'flat' && !!entity.password);
  return undefined;
}

/**
 * A group's members without the server's placeholder (#463), none when the
 * placeholder was all the change held: a group's creation, or its last
 * member's removal, which puts the placeholder back. A count the server gave
 * with a sample loses the placeholder when the sample holds it.
 */
function withoutPlaceholder(
  name: string,
  delta: AuditDelta,
  placeholder: string | undefined
): AuditDelta | undefined {
  if (!placeholder || delta.changed || name.toLowerCase() !== 'member')
    return delta;
  const target = comparableDn(placeholder);
  const kept = (values: string[] | undefined): string[] | undefined =>
    values?.filter(value => comparableDn(value) !== target);
  const less = (
    count: number | undefined,
    before: string[] | undefined,
    after: string[] | undefined
  ): number | undefined =>
    count === undefined
      ? undefined
      : count - ((before?.length ?? 0) - (after?.length ?? 0));
  const added = kept(delta.added);
  const removed = kept(delta.removed);
  const left: AuditDelta = {
    ...delta,
    added,
    removed,
    addedCount: less(delta.addedCount, delta.added, added),
    removedCount: less(delta.removedCount, delta.removed, removed),
  };
  return added?.length || removed?.length ? left : undefined;
}

/**
 * Whether a move only renamed its entry (#464): the server says `moved` for
 * any change of DN, a new parent or a new name. It records no former DN, but
 * the change of the attribute naming the entry, and `orgTo` when the
 * organization changed: a new name with the organization kept is a rename.
 * One that changed both stays a move, its identifier's line saying the rename.
 */
function renamed(record: AuditRecord): boolean {
  if (record.operation !== 'moved' || record.orgTo) return false;
  const naming = record.dn
    .slice(0, record.dn.indexOf('='))
    .trim()
    .toLowerCase();
  return Object.entries(record.deltas ?? {}).some(
    ([name, delta]) =>
      name.toLowerCase() === naming &&
      !!(delta.added?.length || delta.removed?.length)
  );
}

/** One attribute's change, in words. */
function changeLine(
  naming: HistoryNaming,
  attribute: string,
  delta: AuditDelta
): string {
  const t = naming.translator.t.bind(naming.translator);
  if (delta.changed) return t('history.change.secret', { attribute });
  const added = shown(delta.added, naming, delta.valueTruncated);
  const removed = shown(delta.removed, naming, delta.valueTruncated);
  // A sample of the values, and how many there were in all
  const list = (values: string[], count?: number): string =>
    count && count > values.length
      ? t('history.change.sampled', { values: values.join(', '), count })
      : values.join(', ');
  if (!delta.truncated && added.length <= 1 && removed.length <= 1)
    return t('history.change.value', {
      attribute,
      from: removed[0] ?? '—',
      to: added[0] ?? '—',
    });
  const parts = [
    added.length
      ? t('history.change.added', { values: list(added, delta.addedCount) })
      : '',
    removed.length
      ? t('history.change.removed', {
          values: list(removed, delta.removedCount),
        })
      : '',
  ].filter(Boolean);
  return t('history.change.list', { attribute, changes: parts.join('; ') });
}

/**
 * A change of a group's membership rule: _Membership: old → new_, each rule
 * as the group's card says it rather than as its JSON. A rule the server cut
 * is said to be one too long to be recorded whole, not one the console cannot
 * read: the group's rule may be fine.
 */
function ruleLine(
  naming: HistoryNaming,
  ruleWords: (raw: string) => string,
  delta: AuditDelta
): string {
  const t = naming.translator.t.bind(naming.translator);
  const ruleText = (values: string[] | undefined): string => {
    const raw = values?.[0];
    if (!raw) return '—';
    return delta.valueTruncated && raw.length >= VALUE_CAP
      ? t('history.change.ruleCut')
      : ruleWords(raw);
  };
  return t('history.change.value', {
    attribute: t('rule.membership'),
    from: ruleText(delta.removed),
    to: ruleText(delta.added),
  });
}

/**
 * A record in words.
 *
 * @param record as the server lists it
 * @param naming what names its entry, organizations and attributes
 */
export function describeRecord(
  record: AuditRecord,
  naming: HistoryNaming
): RecordWords {
  const { translator } = naming;
  const t = translator.t.bind(translator);
  const known = (key: string, fallback: string): string => {
    const said = t(key);
    return said === key ? fallback : said;
  };
  const attributes = entityOf(record, naming.entities)?.schema.attributes;
  const label = (name: string): string => {
    const own = Object.keys(attributes ?? {}).find(
      key => key.toLowerCase() === name.toLowerCase()
    );
    return attributeLabel(
      own ?? name,
      own ? attributes?.[own] : undefined,
      translator.language
    );
  };
  // An entry created or deleted lists every value it held: its classes say
  // nothing to the reader.
  const whole = record.operation === 'created' || GONE.has(record.operation);
  const { ruleWords } = naming;
  const ruleAttribute = naming.ruleAttribute?.toLowerCase();
  const changes = Object.entries(record.deltas ?? {})
    .filter(([name]) => !(whole && name.toLowerCase() === 'objectclass'))
    .filter(([name]) => !naming.hides?.(name))
    .map(
      ([name, delta]) =>
        [name, withoutPlaceholder(name, delta, naming.placeholder)] as const
    )
    .filter((change): change is [string, AuditDelta] => !!change[1])
    .map(([name, delta]) =>
      ruleWords && name.toLowerCase() === ruleAttribute
        ? ruleLine(naming, ruleWords, delta)
        : changeLine(naming, label(name), delta)
    );
  const where = [record.org, record.orgTo]
    .filter((dn): dn is string => !!dn)
    .map(dn => naming.pathOf(dn))
    .join(' → ');
  return {
    operation: renamed(record)
      ? t('history.operation.renamed')
      : known(`history.operation.${record.operation}`, record.operation),
    kind: known(`history.type.${record.type}`, record.type),
    name: rdnValue(record.dn),
    who: record.actor || t('history.automatic'),
    where,
    changes,
  };
}

/**
 * The records as the items of a list.
 *
 * @param records newest first
 * @param naming what names them
 * @param withEntry whether each names its entry: not on the entry's own card
 */
export function historyItems(
  records: AuditRecord[],
  naming: HistoryNaming,
  withEntry: boolean
): SafeHtml {
  return html`${records.map(record => {
    const words = describeRecord(record, naming);
    const href = GONE.has(record.operation)
      ? undefined
      : naming.relationHref?.(record.dn);
    // When, in the reader's time zone; the file keeps the time stored
    const when =
      formatInstant(record.time, naming.translator.language) ?? record.time;
    const meta = [when, words.who, words.where].filter(Boolean);
    return html`<li class="dc-history-item" data-history-record tabindex="-1">
      <p class="dc-history-head"><strong>${words.operation}</strong>${
        withEntry
          ? html` ${
              href ? html`<a href="${href}">${words.name}</a>` : words.name
            } <span class="dc-muted">(${words.kind})</span>`
          : ''
      }</p>
      <p class="dc-muted dc-history-meta">${meta.join(' · ')}</p>
      ${
        words.changes.length
          ? html`<ul class="dc-history-changes">${words.changes.map(
              line => html`<li>${line}</li>`
            )}</ul>`
          : ''
      }
    </li>`;
  })}`;
}

/**
 * The records as a CSV file: the time as stored (ISO 8601, UTC), then each
 * record as the page says it, the changes one a line in their cell. Each
 * line is kept from being read as a formula, as `writeCsv` keeps a cell: a
 * spreadsheet reads every line of a cell.
 *
 * @param records newest first
 * @param naming what names them
 */
export function historyCsv(
  records: AuditRecord[],
  naming: HistoryNaming
): string {
  const t = naming.translator.t.bind(naming.translator);
  return writeCsv([
    [
      t('history.column.time'),
      t('history.column.who'),
      t('history.column.operation'),
      t('history.column.kind'),
      t('history.column.entry'),
      t('history.column.dn'),
      t('history.column.organization'),
      t('history.column.changes'),
    ],
    ...records.map(record => {
      const words = describeRecord(record, naming);
      return [
        record.time,
        words.who,
        words.operation,
        words.kind,
        words.name,
        record.dn,
        words.where,
        // Split again: a value may hold a line break of its own
        words.changes.join('\n').split('\n').map(unformula).join('\n'),
      ];
    }),
  ]);
}
