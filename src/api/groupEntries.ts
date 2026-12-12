/**
 * The groups a `memberOf` names, read in as few list calls as the server
 * takes: one per group entity and per batch of names, asking only what a
 * card shows — never their members.
 *
 * Names are batched so that a card of an account in hundreds of groups keeps
 * a URL a reverse proxy accepts, and an OR filter under the server's size
 * limit. A group whose name no raw filter can hold, or whose list fails, is
 * left out: the caller reads it one by one.
 *
 * A group's members, accounts and groups alike, are read the same way: the
 * groups by an OR filter, the accounts by `ids=` (ldap-rest 2.11.0, #416).
 *
 * @module twake-directory-manager/api/groupEntries
 */

import { mapLimit } from '../shared/pool';
import { comparableDn, parentDn, rdnValue } from '../format';
import type { EntityDescriptor, Entry } from '../types';

/** Groups asked for in one OR filter. */
export const GROUP_FILTER_LIMIT = 50;

/**
 * Identifiers a flat list reads in one `ids=`, the most ldap-rest takes
 * (2.11.0, linagora/ldap-rest#917).
 */
export const IDS_LIMIT = 200;

/**
 * Characters the names of one call take in its URL, encoded: well under the
 * 8 KB request line a reverse proxy commonly accepts (nginx's default), which
 * 200 identifiers of some 37 characters would reach.
 */
export const URL_BUDGET = 4000;

/**
 * A group's name a raw OR filter can hold. ldap-rest's `match` takes
 * `[\w*=()&|, .@'-]`, but a parenthesis or an asterisk would change what
 * the filter asks for, so those stay out too. A name outside this set is
 * read one by one rather than put in a filter built here.
 */
const FILTER_SAFE_NAME = /^[\w .@',-]+$/;

/** Reads one group entity's entries for the names its filter holds. */
export type GroupList = (
  entity: EntityDescriptor,
  names: string[]
) => Promise<Entry[]>;

/** Lists in flight at once: a long run of batches is not sent all together. */
const LIST_CONCURRENCY = 5;

/** The entities a DN may belong to: the groups, for a `memberOf`. */
const isGroup = (entity: EntityDescriptor): boolean => entity.kind === 'group';

/**
 * The OR filter a group list takes for the groups named, by their main
 * attribute: the names are those {@link readGroupEntries} lets through.
 *
 * @param entity the groups' entity
 * @param names the groups' names
 */
export function orFilter(entity: EntityDescriptor, names: string[]): string {
  return `(|${names.map(name => `(${entity.mainAttribute}=${name})`).join('')})`;
}

/**
 * A flat entity's entries for the names given, those with a DN, in one
 * `ids=` list (ldap-rest 2.11.0, linagora/ldap-rest#917), the server
 * escaping each name. A name holding a comma, which `ids` would split in
 * two, is read alone; one whose read fails is left out.
 *
 * @param names the entries' names, at most {@link IDS_LIMIT}
 * @param list reads the entries an `ids=` names
 * @param get reads one entry
 * @returns the entries read
 */
async function flatEntries(
  names: string[],
  list: (ids: string[]) => Promise<Entry[]>,
  get: (name: string) => Promise<Entry>
): Promise<Entry[]> {
  const ids = names.filter(name => !name.includes(','));
  const found = ids.length ? await list(ids) : [];
  for (const name of names.filter(name => name.includes(','))) {
    const entry = await get(name).catch(() => undefined);
    if (entry?.dn) found.push(entry);
  }
  return found;
}

/**
 * The entity whose branch holds a DN directly.
 *
 * @param entities entities the console knows
 * @param dn the entry
 * @param accepts the entities to look among
 * @returns the entity, none when no accepted one has that branch
 */
export function entityOfDn(
  entities: EntityDescriptor[],
  dn: string,
  accepts: (entity: EntityDescriptor) => boolean = isGroup
): EntityDescriptor | undefined {
  const parent = parentDn(dn);
  return entities.find(
    item =>
      accepts(item) &&
      !!item.base &&
      !!parent &&
      comparableDn(item.base) === comparableDn(parent)
  );
}

/**
 * The entries the given DNs name, read through `list`.
 *
 * @param dns the entries' DNs, as `memberOf` or a group's members give them
 * @param entities entities the console knows: the accepted ones are read
 * @param list reads one entity's entries for the names given
 * @param accepts the entities the DNs may belong to: the groups, by default;
 *   a group's members are accounts and groups alike (#416)
 * @param size how many names an entity's list takes at once: the groups take
 *   an OR filter of {@link GROUP_FILTER_LIMIT}; a flat entity's list takes no
 *   raw filter (ldap-rest filters it only with `attribute`), so a member of
 *   one is read {@link IDS_LIMIT} at once by `ids=` (see {@link flatEntries})
 * @returns the entries the lists answered
 */
export async function readGroupEntries(
  dns: string[],
  entities: EntityDescriptor[],
  list: GroupList,
  accepts: (entity: EntityDescriptor) => boolean = isGroup,
  size: (entity: EntityDescriptor) => number = () => GROUP_FILTER_LIMIT
): Promise<Entry[]> {
  const byEntity = new Map<EntityDescriptor, Set<string>>();
  for (const dn of dns) {
    const entity = entityOfDn(entities, dn, accepts);
    const name = rdnValue(dn);
    // A name is held back from a filter only where it goes into one: a
    // group list's; an `ids=` is escaped by the server.
    if (!entity || (entity.kind === 'group' && !FILTER_SAFE_NAME.test(name)))
      continue;
    const names = byEntity.get(entity) ?? new Set<string>();
    names.add(name);
    byEntity.set(entity, names);
  }
  const found = await mapLimit(
    [...byEntity].flatMap(([entity, names]) =>
      batches([...names], size(entity), URL_BUDGET).map(run => ({
        entity,
        run,
      }))
    ),
    LIST_CONCURRENCY,
    ({ entity, run }) => list(entity, run)
  );
  return found.flat();
}

/**
 * `names` in runs one call can carry: a long URL is refused by a reverse
 * proxy, and a long OR filter may reach the server's size limit. A run ends
 * at `size` names, or before its names, encoded and each with the comma or
 * the filter around it, pass `budget` characters.
 *
 * @param names what to split
 * @param size the most names one run holds
 * @param budget the most characters one run's names take
 * @returns the runs
 */
function batches(names: string[], size: number, budget: number): string[][] {
  const runs: string[][] = [];
  let run: string[] = [];
  let length = 0;
  for (const name of names) {
    const cost = encodeURIComponent(name).length + 3;
    if (run.length > 0 && (run.length === size || length + cost > budget)) {
      runs.push(run);
      run = [];
      length = 0;
    }
    run.push(name);
    length += cost;
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

/** How {@link readMemberEntries} reads, through the client. */
export interface MemberReads {
  /** What the members table shows of an entity's entries, to ask for */
  attributes(entity: EntityDescriptor): string;
  /** An entity's list for a query, the entries with a DN */
  list(
    entity: EntityDescriptor,
    query: Record<string, string>
  ): Promise<Entry[]>;
  /** One entry */
  get(entity: EntityDescriptor, name: string): Promise<Entry>;
}

/** What {@link readMemberEntries} read. */
export interface MemberEntries {
  /** The entries the lists answered */
  entries: Entry[];
  /**
   * Whether a list failed: its names were not read, and the caller says so
   * rather than show them as if the server had none
   */
  failed: boolean;
}

/**
 * The entries a group's members name, accounts and groups alike (#416). A
 * group is read through the OR filter its list takes,
 * {@link GROUP_FILTER_LIMIT} names a call; an account through
 * {@link flatEntries}, {@link IDS_LIMIT} names a call by `ids=`; either
 * within {@link URL_BUDGET}. Five lists or reads are in flight at once. A
 * list that fails reads none of its names, and the answer says one failed.
 *
 * @param dns the members' DNs
 * @param entities entities the console knows
 * @param reads how to read
 * @returns the entries read, and whether a list failed
 */
export async function readMemberEntries(
  dns: string[],
  entities: EntityDescriptor[],
  reads: MemberReads
): Promise<MemberEntries> {
  let failed = false;
  const entries = await readGroupEntries(
    dns,
    entities,
    (entity, names) => {
      const list = (query: Record<string, string>): Promise<Entry[]> =>
        reads.list(entity, { ...query, attributes: reads.attributes(entity) });
      return (
        entity.kind === 'group'
          ? list({ match: orFilter(entity, names) })
          : flatEntries(
              names,
              ids => list({ ids: ids.join(',') }),
              name => reads.get(entity, name)
            )
      ).catch(() => {
        failed = true;
        return [];
      });
    },
    entity => entity.kind !== 'organization',
    entity => (entity.kind === 'group' ? GROUP_FILTER_LIMIT : IDS_LIMIT)
  );
  return { entries, failed };
}
