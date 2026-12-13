/**
 * The History of ldap-rest's `core/ldap/audit` (2.10.0, filters of 2.12.0),
 * as its configuration names it (`features.audit`): the records of the
 * changes made to the directory, newest first, scoped by the server to the
 * branches the caller reads (#419). The plugin serves them only when it
 * stores them in PostgreSQL (`history: true`); the console shows nothing of
 * it otherwise.
 *
 * @module twake-directory-manager/api/audit
 */

/** What a change did to one attribute, as the server records it. */
export interface AuditDelta {
  added?: string[];
  removed?: string[];
  /** How many were added, when `added` is a sample */
  addedCount?: number;
  /** How many were removed, when `removed` is a sample */
  removedCount?: number;
  /** The values were sampled */
  truncated?: boolean;
  /** A value was cut */
  valueTruncated?: boolean;
  /** A password or a binary value: changed, its value never recorded */
  changed?: boolean;
}

/** What a record says the write was. */
export type AuditOperation =
  'created' | 'changed' | 'moved' | 'deleted' | 'restored' | 'purged';

/** The kinds of entries the server tells apart. */
export type AuditType = 'account' | 'group' | 'organization';

/** One change, as `GET /v1/audit` lists it. */
export interface AuditRecord {
  /** ISO 8601 */
  time: string;
  /** Who made it; none for the server's own scheduled work */
  actor?: string;
  source?: string;
  requestId?: string;
  /** The entry, under its name after the write */
  dn: string;
  entryUUID?: string;
  type: string;
  operation: AuditOperation;
  /** Its organization at write time; where a move took it from */
  org?: string;
  /** Where a move took it, when that changed its organization */
  orgTo?: string;
  deltas: Record<string, AuditDelta>;
}

/** What the History is narrowed by; every filter is optional. */
export interface AuditFilters {
  /** An entry by its DN, followed across renames and moves */
  entry?: string;
  actor?: string;
  operation?: AuditOperation;
  type?: AuditType;
  /** An organization, with the ones under it */
  org?: string;
  /** ISO 8601 bounds */
  from?: string;
  to?: string;
}

/** A page of records, and where the next one starts when there is one. */
export interface AuditPage {
  records: AuditRecord[];
  cursor?: string;
}

/** What `features.audit` says. */
export interface AuditFeature {
  enabled?: boolean;
  /** Whether the records are stored and served (PostgreSQL) */
  history?: boolean;
  retentionDays?: number;
  endpoints?: { history?: string };
}

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/** The most records the server gives in one page. */
const SERVER_PAGE = 1000;

/** The History's route; none until the configuration is read. */
export class AuditRoutes {
  private feature?: AuditFeature;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the route from the configuration's `features.audit`.
   *
   * @param feature it, none for a server without the plugin
   */
  discover(feature?: AuditFeature): void {
    // The plugin that only emits its stream serves no History.
    this.feature =
      feature?.enabled === true &&
      feature.history === true &&
      feature.endpoints?.history
        ? feature
        : undefined;
  }

  /** Whether the server serves the History. */
  get served(): boolean {
    return !!this.feature;
  }

  /** The days a record is kept. */
  get retentionDays(): number {
    return this.feature?.retentionDays ?? 365;
  }

  /**
   * A page of the records the caller reads, newest first.
   *
   * @param filters what to narrow them by
   * @param limit the most records in the page
   * @param cursor where the page starts, as the previous one said
   */
  async page(
    filters: AuditFilters,
    limit: number,
    cursor?: string
  ): Promise<AuditPage> {
    const path = this.feature?.endpoints?.history;
    if (!path) throw new Error('The server serves no History');
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(filters))
      if (value) query.set(name, String(value));
    if (filters.org) query.set('orgSubtree', 'true');
    query.set('limit', String(limit));
    if (cursor) query.set('cursor', cursor);
    const answer = await this.call<{
      entries?: AuditRecord[];
      cursor?: string;
    }>(`${path}?${query.toString()}`);
    return { records: answer.entries ?? [], cursor: answer.cursor };
  }

  /**
   * The records the caller reads, page after page, up to a bound.
   *
   * @param filters what to narrow them by
   * @param cap the most records read
   * @returns them, and whether more were left out
   */
  async collect(
    filters: AuditFilters,
    cap: number
  ): Promise<{ records: AuditRecord[]; capped: boolean }> {
    const records: AuditRecord[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.page(
        filters,
        Math.min(SERVER_PAGE, cap - records.length),
        cursor
      );
      records.push(...page.records);
      cursor = page.cursor;
    } while (cursor && records.length < cap);
    return { records, capped: !!cursor };
  }
}
