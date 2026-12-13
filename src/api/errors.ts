/**
 * The errors of the client's requests: the one a failed answer is thrown
 * as, carrying its status and the refusal ldap-rest describes, and what a
 * failure says of a search too broad for the directory. Moved out of
 * `ConsoleApiClient.ts`, at its line ceiling, unchanged.
 *
 * @module twake-directory-manager/api/errors
 */

import type { Refusal } from '../types';

/**
 * An `Error` carrying the status the answer came with. The status is what
 * tells an endpoint the server does not serve from one it refused, so it is
 * attached whatever the body turned out to hold. A refusal ldap-rest
 * describes (see {@link Refusal}) is attached too, for the console to say it
 * in its own words.
 *
 * @param message message to show
 * @param status HTTP status of the answer
 * @param body the answer, when it was JSON
 * @returns the error to throw
 */
export function statusError(
  message: string,
  status: number,
  body?: unknown
): Error & { status: number; refusal?: Refusal } {
  const error = new Error(message) as Error & {
    status: number;
    refusal?: Refusal;
  };
  error.status = status;
  const { code, attribute, value, domains, condition, trashId } = (body ??
    {}) as Record<string, unknown>;
  if (typeof code === 'string')
    error.refusal = {
      code,
      ...(typeof attribute === 'string' ? { attribute } : {}),
      ...(typeof value === 'string' ? { value } : {}),
      ...(Array.isArray(domains) ? { domains: domains.map(String) } : {}),
      ...(Number.isInteger(condition) && (condition as number) > 0
        ? { condition: condition as number }
        : {}),
      ...(typeof trashId === 'string' ? { trashId } : {}),
    };
  return error;
}

/**
 * Whether a failure is one a search too broad for the directory ends in.
 *
 * `422` is ldap-rest saying so, and `502` or `504` a proxy giving up on the
 * unbounded search before the server did. The last two have other causes
 * too, which is why what is said about them stays hedged — but each is
 * worth trying something narrower after.
 *
 * Not `500`. ldap-rest 0.12.0 reported the same refusal that way, and this
 * read every `500` as too broad for it; on a current server a `500` is a
 * failure of the server's own, and advising a narrower search hid it — a
 * pointer search even passed it off as an answer cut short.
 *
 * @param err what a request threw
 * @returns true for those three statuses
 */
export function tooBroad(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 422 || status === 502 || status === 504;
}
