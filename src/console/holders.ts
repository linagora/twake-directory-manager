/**
 * The accounts holding a role on an organization, as the card's _Who
 * administers this_ and the Administrators page name them (#413, #422): the
 * delegations name them by DN, and the console reads their names and their
 * states itself, through the accounts' lists by `ids=`
 * (`ConsoleApiClient.memberEntries`). An account the caller may not read
 * keeps its identifier.
 *
 * @module twake-directory-manager/console/holders
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import type { Role } from '../api/delegations';
import { entityOfDn } from '../api/groupEntries';
import { stateLabel } from '../components/EntityDetail';
import {
  accountState,
  comparableDn,
  entryValue,
  inactiveState,
  rdnValue,
} from '../format';
import { html, type SafeHtml } from '../shared/html';
import type { Entry } from '../types';
import type { ConsoleContext } from './context';

/** An account holding a role, as named. */
export interface Holder {
  dn: string;
  /** Its full name, else its identifier */
  name: string;
  /** Its identifier, the value of its RDN */
  id: string;
  email: string;
  /**
   * Its state, by name; _Unknown_ when the account was not read (the caller
   * may not read it, or the read failed), rather than nothing, which would
   * pass for an account in order
   */
  status: string;
  /** The account is disabled, closed or to be deleted: no role is exercised */
  inactive: boolean;
  /** Its card's address, when a page shows it */
  href?: string;
}

/** The first value of an attribute, as text. */
function first(entry: Entry | undefined, name: string | undefined): string {
  const value = entry && name ? entryValue(entry, name) : undefined;
  const one = Array.isArray(value) ? value[0] : value;
  return one == null ? '' : String(one);
}

/**
 * Name the accounts holding a role.
 *
 * @param ctx the console, for its client, its entities and its words
 * @param dns the accounts, each once or not
 * @returns each account by its DN as compared, and whether a read failed
 */
export async function readHolders(
  ctx: ConsoleContext,
  dns: string[]
): Promise<{ holders: Map<string, Holder>; failed: boolean }> {
  const unique = [...new Map(dns.map(dn => [comparableDn(dn), dn])).values()];
  const entities = ctx.entities();
  const read = new Map<string, Entry>();
  let failed = false;
  if (unique.length) {
    try {
      const answered = await ctx.api.memberEntries(unique, entities);
      for (const entry of answered.entries)
        read.set(comparableDn(String(entry.dn)), entry);
      failed = answered.failed;
    } catch {
      failed = true;
    }
  }
  const holders = new Map<string, Holder>();
  for (const dn of unique) {
    const owner = entityOfDn(
      entities,
      dn,
      entity => entity.kind !== 'organization'
    );
    const entry = read.get(comparableDn(dn));
    const status = owner?.accountStatus;
    const value = first(entry, status);
    const state = owner && value ? accountState(owner, status, value) : '';
    const id = rdnValue(dn);
    holders.set(comparableDn(dn), {
      dn,
      id,
      name:
        first(entry, owner && roleAttribute(owner.schema, 'displayName')) || id,
      email: first(entry, owner && roleAttribute(owner.schema, 'primaryEmail')),
      status: !entry
        ? ctx.t('administrators.stateUnknown')
        : state
          ? stateLabel(ctx.translator(), state)
          : value,
      inactive: inactiveState(state),
      // Linked only when read: an account the caller may not read has no
      // card they could open.
      href: entry ? ctx.relationHref(dn, true) : undefined,
    });
  }
  return { holders, failed };
}

/** A holder as {@link readHolders} names it, or by its DN when it did not. */
export function holderOf(holders: Map<string, Holder>, dn: string): Holder {
  const id = rdnValue(dn);
  return (
    holders.get(comparableDn(dn)) ?? {
      dn,
      id,
      name: id,
      email: '',
      status: '',
      inactive: false,
    }
  );
}

/**
 * What a role is called.
 *
 * @param t the translator's `t`
 * @param role the role, as the delegations name it
 */
export function roleLabel(t: (key: string) => string, role: Role): string {
  return t(`administrators.role.${role}`);
}

/**
 * A holder by name, a link to their card when a page shows it, and _Account
 * not active_ when it is not.
 *
 * @param t the translator's `t`
 * @param holder the account
 */
export function holderMarkup(
  t: (key: string) => string,
  holder: Holder
): SafeHtml {
  const name = holder.href
    ? html`<a href="${holder.href}">${holder.name}</a>`
    : html`${holder.name}`;
  return html`${name}${
    holder.inactive
      ? html` <span class="dc-tag dc-tag-inactive" data-inactive>${t(
          'administrators.inactive'
        )}</span>`
      : ''
  }`;
}
