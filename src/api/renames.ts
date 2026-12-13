/**
 * The routes that change where an entry stands rather than what it holds
 * (#410): an account's or a group's rename, which ldap-rest publishes as
 * the entity's `rename` (`POST …/:id/rename`), and an organization's move
 * (`ldapOrganizations.endpoints.move`), which answers once the entries
 * attached to it follow (`core/ldap/departmentSync`).
 *
 * @module twake-directory-manager/api/renames
 */

import type { EntityDescriptor } from '../types';

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/** What a rename or a move answered. */
export interface RenameOutcome {
  /** The entry's DN now, when the server said it */
  dn?: string;
  /**
   * Whether every entry naming it follows. `false` on a `207`: the rename
   * or the move is done, some references were left behind, and the same
   * request finishes them
   */
  complete: boolean;
}

/** The answer of both routes: `dn` for a rename, `newDn` for a move. */
interface Answer {
  success?: boolean;
  dn?: string;
  newDn?: string;
}

/** Read an answer: `success: false` is the `207` of a partial rewrite. */
function outcome(answer: Answer | null, dn?: string): RenameOutcome {
  return {
    ...(dn ? { dn } : {}),
    complete: answer?.success !== false,
  };
}

/** The rename and move routes; the move none until the configuration is read. */
export class RenameRoutes {
  /** The organizations' move route, `:dn` standing for the organization */
  private moveRoute?: string;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the organizations' move route from the configuration.
   *
   * @param move `ldapOrganizations.endpoints.move`, none for a server that
   *   publishes no move
   */
  discover(move?: string): void {
    this.moveRoute = move && move.includes(':dn') ? move : undefined;
  }

  /** Whether the server publishes the move of an organization. */
  get movesOrganizations(): boolean {
    return !!this.moveRoute;
  }

  /**
   * Give an account or a group a new identifier: its DN changes, and the
   * server points the groups, owners and delegations naming it at the new
   * one. Sent again once done, it finishes what a `207` left behind.
   *
   * @param entity the entry's entity, which publishes `rename`
   * @param id its identifier now
   * @param newId the one it takes
   * @returns its new DN, and whether every reference follows
   */
  async rename(
    entity: EntityDescriptor,
    id: string,
    newId: string
  ): Promise<RenameOutcome> {
    const answer = await this.call<Answer | null>(
      `${entity.endpoint}/${encodeURIComponent(id)}/rename`,
      { method: 'POST', body: JSON.stringify({ newId }) }
    );
    return outcome(answer, answer?.dn);
  }

  /**
   * Move an organization under another, with what lies under it. The server
   * answers once the entries attached to it, and below it, have their new
   * link and path; sent again once done, the same request finishes what a
   * `207` left behind.
   *
   * @param dn the organization
   * @param targetOrgDn the organization it goes under
   * @returns its new DN, and whether every entry naming it follows
   * @throws when the server publishes no move
   */
  async moveOrganization(
    dn: string,
    targetOrgDn: string
  ): Promise<RenameOutcome> {
    if (!this.moveRoute) throw new Error('No organization move is published');
    // `/organizations/:dn/move` names the organization once; a route
    // naming it twice is no route ldap-rest publishes.
    const answer = await this.call<Answer | null>(
      this.moveRoute.replace(':dn', encodeURIComponent(dn)),
      { method: 'POST', body: JSON.stringify({ targetOrgDn }) }
    );
    return outcome(answer, answer?.newDn);
  }
}
