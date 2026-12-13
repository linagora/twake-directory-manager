/**
 * Who holds a role on the organizations, in one request:
 * `GET /v1/authz/delegations` of ldap-rest's `authzScope`
 * (linagora/ldap-rest#920, 2.12.0), read as the caller, so that it holds
 * nothing they could not read one organization at a time (#413, #422).
 *
 * - `base`: the organizations of a subtree naming a holder (the whole tree
 *   when none is given), by path, and the groups delegating to one of them
 *   or above;
 * - `entry`: the organizations from an entry's own up to the top, in chain
 *   order, `effective` giving each holder once in the strongest role along
 *   it, `enclosing` saying the chain goes on above what the caller reads.
 *
 * The role lists are DNs: the console reads the accounts' names itself.
 *
 * @module twake-directory-manager/api/delegations
 */

import { comparableDn } from '../format';

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string) => Promise<T>;

/** The roles an organization names, strongest first. */
export const ROLES = ['admins', 'helpdesk', 'readers'] as const;

/** One of them. */
export type Role = (typeof ROLES)[number];

/** Who holds each role, as DNs. */
export type Holders = Record<Role, string[]>;

/** An organization naming role holders. */
export interface DelegatedOrganization extends Holders {
  dn: string;
  name?: string;
  path?: string;
}

/** What the route answered, every list present. */
export interface Delegations {
  organizations: DelegatedOrganization[];
  /** The groups delegating the management of their members, and to whom */
  groups: { dn: string; organizations: string[] }[];
  /** With `entry`: each holder once, in the strongest role of the chain */
  effective?: Holders;
  /** With `entry`: the chain goes on above what the caller reads */
  enclosing: boolean;
  /** More matched than answered, or the directory cut the read short */
  truncated: boolean;
}

/** The most organizations the route answers at once. */
export const DELEGATIONS_LIMIT = 1000;

/**
 * What to ask: the chain of an `entry`, or a subtree (`base`, the whole tree
 * the caller reads when none), at most `limit` organizations.
 */
export interface DelegationsQuery {
  entry?: string;
  base?: string;
  limit?: number;
}

/** A list of DNs, whatever the answer held. */
function dns(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

/** The holders an answer names, every role present. */
function holders(value: Partial<Record<Role, unknown>> | undefined): Holders {
  return {
    admins: dns(value?.admins),
    helpdesk: dns(value?.helpdesk),
    readers: dns(value?.readers),
  };
}

/**
 * Read who holds a role on the organizations.
 *
 * @param call the client's request
 * @param apiPrefix the API's prefix, as the configuration names it
 * @param query `entry` for the chain of one entry; `base` for a subtree,
 *   the whole tree the caller reads when none is given; `limit`, the most
 *   organizations answered over a subtree ({@link DELEGATIONS_LIMIT} by
 *   default)
 * @returns the answer, every list present
 */
export async function readDelegations(
  call: Call,
  apiPrefix: string,
  query: DelegationsQuery = {}
): Promise<Delegations> {
  const search = query.entry
    ? `entry=${encodeURIComponent(query.entry)}`
    : `${
        query.base ? `base=${encodeURIComponent(query.base)}&` : ''
      }limit=${query.limit ?? DELEGATIONS_LIMIT}`;
  const found = await call<{
    organizations?: (Partial<Record<Role, unknown>> & {
      dn: string;
      name?: string;
      path?: string;
    })[];
    groups?: { dn: string; organizations?: unknown }[];
    effective?: Partial<Record<Role, unknown>>;
    enclosing?: boolean;
    truncated?: boolean;
  } | null>(`${apiPrefix}/v1/authz/delegations?${search}`);
  return {
    organizations: (found?.organizations ?? []).map(organization => ({
      dn: organization.dn,
      name: organization.name,
      path: organization.path,
      ...holders(organization),
    })),
    groups: (found?.groups ?? []).map(group => ({
      dn: group.dn,
      organizations: dns(group.organizations),
    })),
    effective: found?.effective ? holders(found.effective) : undefined,
    enclosing: found?.enclosing === true,
    truncated: found?.truncated === true,
  };
}

/**
 * The strongest role an account holds among holders: what the scope rules it
 * to be along a chain.
 *
 * @param holders who holds each role
 * @param dn the account
 * @returns its role, or none
 */
export function roleOf(holders: Holders, dn: string): Role | undefined {
  const wanted = comparableDn(dn);
  return ROLES.find(role =>
    holders[role].some(holder => comparableDn(holder) === wanted)
  );
}

/**
 * Whether the organizations an answer lists may be cut short. `truncated`
 * says more organizations matched, more groups did, or the directory ended
 * the read: only groups at the limit, the organizations under it, clears
 * the organizations.
 *
 * @param answer what the server answered
 * @param limit the `limit` asked
 */
export function organizationsCut(answer: Delegations, limit: number): boolean {
  return (
    answer.truncated &&
    (answer.organizations.length >= limit || answer.groups.length < limit)
  );
}

/**
 * Whether the groups an answer lists may be cut short: as many as the limit,
 * and the answer says more matched.
 *
 * @param answer what the server answered
 * @param limit the `limit` asked
 */
export function groupsCut(answer: Delegations, limit: number): boolean {
  return answer.truncated && answer.groups.length >= limit;
}
