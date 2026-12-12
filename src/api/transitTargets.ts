/**
 * The organizations a hand-over to transit may be addressed to, searched
 * where the deployment names (`transitAddress.targetBases` of the scope,
 * `--authz-transit-target-base` of ldap-rest): `GET /v1/authz/transit-targets`
 * answers their DN, name and path only, the transit branch left out, at most
 * 50, sorted by path (linagora/ldap-rest#906, #421).
 *
 * @module twake-directory-manager/api/transitTargets
 */

import { rdnValue } from '../format';

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string) => Promise<T>;

/** The organizations found, labelled by path, and whether more matched. */
export interface TransitTargets {
  organizations: { dn: string; label: string }[];
  truncated: boolean;
}

/**
 * The addressees whose name or path contain a text, wherever the sender
 * stands.
 *
 * @param call the client's request
 * @param apiPrefix the API's prefix, as the configuration names it
 * @param query text to look for
 * @returns the matches, labelled by path, and whether more matched
 */
export async function readTransitTargets(
  call: Call,
  apiPrefix: string,
  query: string
): Promise<TransitTargets> {
  const found = await call<{
    organizations?: { dn: string; name?: string; path?: string }[];
    truncated?: boolean;
  } | null>(
    `${apiPrefix}/v1/authz/transit-targets?q=${encodeURIComponent(query)}`
  );
  return {
    organizations: (found?.organizations ?? []).map(item => ({
      dn: item.dn,
      label: item.path || item.name || rdnValue(item.dn),
    })),
    truncated: found?.truncated === true,
  };
}
