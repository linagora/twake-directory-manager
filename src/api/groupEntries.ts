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
 * @module twake-directory-manager/api/groupEntries
 */

import { comparableDn, parentDn, rdnValue } from '../format';
import type { EntityDescriptor, Entry } from '../types';

/** Groups asked for in one OR filter. */
const GROUP_FILTER_LIMIT = 50;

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

/** The entities a DN may belong to: the groups, for a `memberOf`. */
const isGroup = (entity: EntityDescriptor): boolean => entity.kind === 'group';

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
 * @returns the entries the lists answered
 */
export async function readGroupEntries(
  dns: string[],
  entities: EntityDescriptor[],
  list: GroupList,
  accepts: (entity: EntityDescriptor) => boolean = isGroup
): Promise<Entry[]> {
  const byEntity = new Map<EntityDescriptor, Set<string>>();
  for (const dn of dns) {
    const entity = entityOfDn(entities, dn, accepts);
    const name = rdnValue(dn);
    if (!entity || !FILTER_SAFE_NAME.test(name)) continue;
    const names = byEntity.get(entity) ?? new Set<string>();
    names.add(name);
    byEntity.set(entity, names);
  }
  const found = await Promise.all(
    [...byEntity].flatMap(([entity, names]) =>
      batches([...names]).map(names => list(entity, names))
    )
  );
  return found.flat();
}

/**
 * `items` in runs the filter can hold: a long URL is refused by a reverse
 * proxy, and a long OR filter may reach the server's size limit.
 *
 * @param items what to split
 * @returns the runs, each of at most {@link GROUP_FILTER_LIMIT}
 */
function batches<T>(items: T[]): T[][] {
  const runs: T[][] = [];
  for (let index = 0; index < items.length; index += GROUP_FILTER_LIMIT)
    runs.push(items.slice(index, index + GROUP_FILTER_LIMIT));
  return runs;
}
