/**
 * The records of the History (#419) in words: what was done to which entry,
 * by whom, when and where, and each attribute's old and new values. Shared
 * by the History page, its CSV file and the History section of a card.
 *
 * A record says what the server stored and nothing more: a password, or a
 * binary value, is said to have changed, its value never recorded.
 *
 * @module twake-directory-manager/components/HistoryList
 */

import type { AuditDelta, AuditPage, AuditRecord } from '../api/audit';
import { writeCsv } from '../csv';
import {
  attributeLabel,
  formatInstant,
  isDnShaped,
  rdnValue,
  withinDn,
} from '../format';
import type { Translator } from '../i18n';
import { background, type Reporter } from '../shared/background';
import { html, render, type SafeHtml } from '../shared/html';
import type { EntityDescriptor } from '../types';

/** What names the entries, the organizations and the attributes of a record. */
export interface HistoryNaming {
  translator: Translator;
  entities: EntityDescriptor[];
  /** An organization by its path */
  pathOf(dn: string): string;
  /** The address of an entry's card, none for one no page shows */
  relationHref?(dn: string): string | undefined;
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

/** Values shown as read: a DN by its first value, `Sales` for `ou=Sales,…`. */
function shown(values: string[] | undefined): string[] {
  return (values ?? []).map(value =>
    isDnShaped(value) ? rdnValue(value) : value
  );
}

/** The entity whose schema names a record's attributes. */
function entityOf(
  record: AuditRecord,
  entities: EntityDescriptor[]
): EntityDescriptor | undefined {
  if (record.type === 'organization')
    return entities.find(entity => entity.kind === 'organization');
  return entities.find(
    entity =>
      entity.kind !== 'organization' &&
      !!entity.base &&
      withinDn(record.dn, entity.base)
  );
}

/** One attribute's change, in words. */
function changeLine(
  t: Translator['t'],
  attribute: string,
  delta: AuditDelta
): string {
  if (delta.changed) return t('history.change.secret', { attribute });
  const added = shown(delta.added);
  const removed = shown(delta.removed);
  const more = (list: string[], count?: number): string =>
    count && count > list.length
      ? `${list.join(', ')} ${t('history.change.moreValues', {
          count: count - list.length,
        })}`
      : list.join(', ');
  if (!delta.truncated && added.length <= 1 && removed.length <= 1)
    return t('history.change.value', {
      attribute,
      from: removed[0] ?? '—',
      to: added[0] ?? '—',
    });
  const parts = [
    added.length
      ? t('history.change.added', { values: more(added, delta.addedCount) })
      : '',
    removed.length
      ? t('history.change.removed', {
          values: more(removed, delta.removedCount),
        })
      : '',
  ].filter(Boolean);
  return `${attribute}: ${parts.join('; ')}`;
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
  const changes = Object.entries(record.deltas ?? {})
    .filter(([name]) => !(whole && name.toLowerCase() === 'objectclass'))
    .map(([name, delta]) => changeLine(t, label(name), delta));
  const where = [record.org, record.orgTo]
    .filter((dn): dn is string => !!dn)
    .map(dn => naming.pathOf(dn))
    .join(' → ');
  return {
    operation: known(`history.operation.${record.operation}`, record.operation),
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
    return html`<li class="dc-history-item" data-history-record>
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
 * record as the page says it, the changes one a line in their cell.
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
        words.changes.join('\n'),
      ];
    }),
  ]);
}

/** The records a card reads at a time. */
export const CARD_PAGE = 20;

export interface HistorySectionOptions {
  naming: HistoryNaming;
  /** A page of the entry's records, from where the last one ended */
  load(cursor?: string): Promise<AuditPage>;
  /** Why a read failed, in words */
  failure(err: unknown): string;
  report?: Reporter;
}

/**
 * The History of an entry, on its card: folded, read once it is opened,
 * newest first, _Show more_ reading the next records.
 */
export class HistorySection {
  /** The records read so far, and where the next ones start */
  private records: AuditRecord[] = [];
  private cursor?: string;
  private read = false;

  constructor(private readonly options: HistorySectionOptions) {}

  /** The folded section. */
  markup(): SafeHtml {
    const t = this.options.naming.translator.t.bind(
      this.options.naming.translator
    );
    return html`
      <section class="dc-card dc-history-card">
        <details class="dc-detail-fold" data-history>
          <summary>${t('history.title')}</summary>
          <div data-history-body></div>
        </details>
      </section>`;
  }

  /**
   * Read the records the first time the section is opened.
   *
   * @param container what the card was drawn into
   */
  bind(container: HTMLElement): void {
    const fold = container.querySelector<HTMLDetailsElement>('[data-history]');
    const body = fold?.querySelector<HTMLElement>('[data-history-body]');
    if (!fold || !body) return;
    fold.addEventListener('toggle', () => {
      if (!fold.open || this.read) return;
      this.read = true;
      background(() => this.more(body), 'readHistory', this.options.report);
    });
  }

  /** Read the next page and draw what is read. */
  private async more(body: HTMLElement): Promise<void> {
    const { naming } = this.options;
    const t = naming.translator.t.bind(naming.translator);
    if (!this.records.length)
      render(body, html`<p class="dc-empty">${t('app.loading')}</p>`);
    try {
      const page = await this.options.load(this.cursor);
      this.records.push(...page.records);
      this.cursor = page.cursor;
    } catch (err) {
      render(
        body,
        html`<p class="dc-empty dc-error-block">${this.options.failure(
          err
        )}</p>`
      );
      return;
    }
    if (!this.records.length) {
      render(body, html`<p class="dc-empty">${t('history.none')}</p>`);
      return;
    }
    render(
      body,
      html`<ol class="dc-history-list">${historyItems(
        this.records,
        naming,
        false
      )}</ol>${
        this.cursor
          ? html`<button type="button" class="dc-button" data-history-more>${t(
              'history.more'
            )}</button>`
          : ''
      }`
    );
    const button = body.querySelector<HTMLButtonElement>('[data-history-more]');
    button?.addEventListener('click', () => {
      button.disabled = true;
      background(() => this.more(body), 'readHistory', this.options.report);
    });
  }
}
