/**
 * The routes of ldap-rest's `core/ldap/trashApi`, as its configuration names
 * them (`features.trash`): the entries a deletion moved to the trash, listed
 * to whoever could write them where they were deleted from, restored or
 * deleted for good (#423).
 *
 * @module twake-directory-manager/api/trash
 */

import { withinDn } from '../format';

/** An entry the trash holds, as the server lists it. */
export interface TrashedEntry {
  /**
   * What restore and purge are given: its DN within the trash
   * (`uid=jdoe,ou=<key>`), the RDN alone before linagora/ldap-rest#883
   */
  id: string;
  /** Where it was deleted from, and is restored to */
  originalDn: string;
  /** `account` or `group` */
  kind?: string;
  displayName?: string;
  mail?: string;
  /** ISO 8601 */
  deletedAt?: string;
  /** Who deleted it, when the server recorded it */
  deletedBy?: string;
  /** The organization it was attached to */
  organization?: string;
}

/** What `features.trash` says. */
export interface TrashFeature {
  retentionDays?: number;
  /** Whether a restore puts the entry's groups and roles back */
  membershipRestore?: boolean;
  /** The trash's own branch, whose deletions are final */
  base?: string;
  /**
   * The branches whose deletions go to the trash, every branch but the
   * trash's own when empty (linagora/ldap-rest#880); unknown when absent
   */
  watchedBases?: string[];
  endpoints?: { list?: string; restore?: string; purge?: string };
}

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/** The trash's routes; none until the configuration is read. */
export class TrashRoutes {
  private feature?: TrashFeature;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the routes from the configuration's `features.trash`.
   *
   * @param feature it, none for a server without the trash's API
   */
  discover(feature?: TrashFeature): void {
    const endpoints = feature?.endpoints;
    this.feature =
      endpoints?.list && endpoints.restore && endpoints.purge
        ? feature
        : undefined;
  }

  /** Whether the server lists, restores and purges the trash. */
  get served(): boolean {
    return !!this.feature;
  }

  /** The days an entry stays in the trash before it is deleted for good. */
  get retentionDays(): number {
    return this.feature?.retentionDays ?? 30;
  }

  /** Whether a restore puts the entry's groups and roles back. */
  get restoresMemberships(): boolean {
    return !!this.feature?.membershipRestore;
  }

  /**
   * Whether a deletion of this DN goes to the trash. Said only when the
   * server names the branches it watches: a promise of a restore must not
   * be made for an entry deleted for good.
   *
   * @param dn an entry, or the base of an entity's entries
   */
  keeps(dn: string): boolean {
    const bases = this.feature?.watchedBases;
    const own = this.feature?.base;
    if (!bases || (own && withinDn(dn, own))) return false;
    return bases.length === 0 || bases.some(base => withinDn(dn, base));
  }

  /** The entries the caller may restore or delete for good. */
  async list(): Promise<{ entries: TrashedEntry[]; truncated: boolean }> {
    const answer = await this.call<{
      entries?: TrashedEntry[];
      truncated?: boolean;
    }>(this.route('list'));
    return { entries: answer.entries ?? [], truncated: !!answer.truncated };
  }

  /**
   * Move an entry back where it was deleted from.
   *
   * @param id its `id` in the listing
   * @param organization the organization to attach it to, its own when none
   * @returns its DN, restored
   */
  async restore(id: string, organization?: string): Promise<string> {
    const answer = await this.call<{ restored: string }>(
      this.route('restore', id),
      {
        method: 'POST',
        body: JSON.stringify(organization ? { organization } : {}),
      }
    );
    return answer.restored;
  }

  /**
   * Delete an entry for good.
   *
   * @param id its `id` in the listing
   */
  async purge(id: string): Promise<void> {
    await this.call(this.route('purge', id), { method: 'DELETE' });
  }

  private route(name: 'list' | 'restore' | 'purge', id?: string): string {
    const path = this.feature?.endpoints?.[name];
    if (!path) throw new Error('The server keeps no trash');
    return id === undefined
      ? path
      : path.replace(':id', encodeURIComponent(id));
  }
}
