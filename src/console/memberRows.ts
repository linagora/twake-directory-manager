/**
 * What the members table of a group's card says of each member: the full
 * name, the address, the state, and whether it is an account or a group
 * nested in the group (#416).
 *
 * The members are DNs, read by `ConsoleApiClient.memberEntries`: a nested
 * group through the group list, 50 names a call, an account through its list
 * by `ids=`, 200 a call, five calls at once at most, each call kept to a URL
 * a proxy takes. A member the
 * server did not answer — one the reader may not read, or whose read
 * failed — keeps its identifier alone.
 *
 * @module twake-directory-manager/console/memberRows
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import { entityOfDn } from '../api/groupEntries';
import { groupLike } from '../components/AttachedTables';
import { stateLabel } from '../components/EntityDetail';
import {
  accountState,
  comparableDn,
  displayValue,
  entryValue,
} from '../format';
import type { EntityDescriptor, Entry } from '../types';
import type { ConsoleContext, MemberInfo, Relations } from './context';

/** The first value of an attribute, as text; empty when there is none. */
function first(entry: Entry | undefined, name: string | undefined): string {
  const value = entry && name ? entryValue(entry, name) : undefined;
  const one = Array.isArray(value) ? value[0] : value;
  return one == null ? '' : String(one);
}

/**
 * Say members of a group on its card. Only the members not said yet are
 * read, so that the card reads the page it shows and the export reads the
 * rest, on demand.
 *
 * @param ctx the console, for its client, its entities and its words
 * @param all the members to say, as the card lists them: completed in place
 */
export async function readMemberRows(
  ctx: ConsoleContext,
  all: Relations['items']
): Promise<void> {
  const items = all.filter(item => !item.member);
  if (!items.length) return;
  const entities = ctx.entities();
  const language = ctx.translator().language;
  const read = new Map<string, Entry>();
  // A failed read leaves the identifiers, as the card always showed them,
  // and says so: the export would otherwise hold them as if that were all.
  let failed: boolean;
  try {
    const answered = await ctx.api.memberEntries(
      items.map(item => item.id),
      entities
    );
    for (const entry of answered.entries)
      read.set(comparableDn(String(entry.dn)), entry);
    failed = answered.failed;
  } catch {
    failed = true;
  }
  if (failed) ctx.toast(ctx.t('members.unread'), true);
  for (const item of items) {
    const owner: EntityDescriptor | undefined = entityOfDn(
      entities,
      item.id,
      entity => entity.kind !== 'organization'
    );
    const entry = read.get(comparableDn(item.id));
    const status = owner?.accountStatus;
    const value = first(entry, status);
    const state =
      owner && status ? accountState(owner, status, value) : undefined;
    const kind = owner && groupLike(owner) ? 'group' : 'account';
    const info: MemberInfo = {
      kind,
      // A nested group is named by its name when its schema has no other.
      name:
        first(entry, owner && roleAttribute(owner.schema, 'displayName')) ||
        (kind === 'group' ? item.label : ''),
      email: first(entry, owner && roleAttribute(owner.schema, 'primaryEmail')),
      status: !value
        ? ''
        : state
          ? stateLabel(ctx.translator(), state)
          : displayValue(
              owner?.schema.attributes[status ?? ''],
              value,
              undefined,
              language
            ),
      ...(state ? { state } : {}),
    };
    item.member = info;
  }
}
