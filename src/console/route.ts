/**
 * What the address names: the hash the console routes on, read into a route.
 * The frame's routing follows here as #220 moves it.
 *
 * @module twake-directory-manager/console/route
 */

/** The address of the password policies page, after `#/`. */
export const POLICIES_KEY = 'password-policies';

/** The address of the Deleted items page, after `#/`. */
export const TRASH_KEY = 'deleted-items';

/** The address of the History page, after `#/` (#419). */
export const HISTORY_KEY = 'history';
/** The address of the Administrators page, after `#/` (#413). */
export const ADMINISTRATORS_KEY = 'administrators';

/** Where the console currently is. */
export interface Route {
  view:
    | 'dashboard'
    | 'entity'
    | 'organizations'
    | 'policies'
    | 'trash'
    | 'administrators'
    | 'history';
  entity?: string;
  id?: string;
}

/**
 * Read `#/entity/id` into a route. A hash is typed, pasted and mailed around,
 * so it is not always the one `go()` wrote: `#/users/50%` throws out of
 * `decodeURIComponent`, and an exception here left the console on "Loading…"
 * for good. A segment that does not decode is taken as it stands.
 *
 * @param hash `window.location.hash`, `#` and all
 * @returns the route it names; the overview for an empty one
 */
export function routeOf(hash: string): Route {
  const [first, second] = hash
    .replace(/^#\/?/, '')
    .split('/')
    .map(segment => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
  if (!first) return { view: 'dashboard' };
  if (first === 'organizations') return { view: 'organizations', id: second };
  if (first === POLICIES_KEY) return { view: 'policies' };
  if (first === TRASH_KEY) return { view: 'trash' };
  if (first === HISTORY_KEY) return { view: 'history' };
  if (first === ADMINISTRATORS_KEY) return { view: 'administrators' };
  return { view: 'entity', entity: first, id: second };
}
