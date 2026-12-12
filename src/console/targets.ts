/**
 * Where the caller may move an entry, as Claim… (`actions/transit.ts`) and
 * Move to… (`actions/move.ts`, #417) offer it: the organizations of the
 * branches they write, listed or searched.
 *
 * @module twake-directory-manager/console/targets
 */

import type { GroupAnswer } from '../components/GroupPicker';
import { comparableDn, withinDn } from '../format';
import type { OrganizationNode } from '../types';
import type { ConsoleContext } from './context';

/**
 * Organizations Claim… and Move to… list into a select when the server can
 * search the tree: past them a select is too long to read, and the walk,
 * one request an organization, kept the panel waiting before it opened.
 */
const LISTED_WHEN_SEARCHABLE = 50;

/**
 * The organizations an entry may be moved into by the caller: listed when
 * the tree is small enough to walk, searched as the operator types
 * otherwise.
 */
export type MoveTargets =
  | { listed: { dn: string; label: string }[] }
  | { search: (query: string) => Promise<GroupAnswer> };

/**
 * Where the caller may move an entry: the organizations of the branches
 * they write, the transit branch left out — an entry goes there by Hand
 * over, which says whom it is for. Claim… and Move to… (#417) offer the
 * same, the server asking for write on the destination, so any other
 * choice would be refused. A scope that restricts nothing offers the whole
 * tree.
 *
 * A tree small enough to walk is offered whole, in a select. A wider one
 * is searched as the operator types, when the server can: the walk stops
 * after a few hundred organizations, and a parent of a thousand left most
 * of its children out of the select, the one the entry was meant for among
 * them. A server that cannot search keeps the select of those walked.
 *
 * @param ctx the console, as an action sees it
 * @returns the organizations, or the search finding them
 * @throws when the tree could not be read
 */
export async function moveTargets(ctx: ConsoleContext): Promise<MoveTargets> {
  const rights = ctx.rights();
  // Only a scope that restricts names a transit branch: one that restricts
  // nothing has none to leave out, and offers the whole tree.
  const transit = rights.transit ? comparableDn(rights.transit) : undefined;
  const roots = rights.restricted ? rights.claimRoots() : undefined;
  const searches = ctx.api.searchesOrganizations;
  // Walked only to know whether the tree is small, when it can be
  // searched: the walk asks once per organization.
  // Stopped as soon as the tree is known to be wider than the bound: a
  // parent of a thousand, read first, needs no 49 more reads to say so.
  const walk = await ctx.api.organizationWalk(
    roots,
    searches ? LISTED_WHEN_SEARCHABLE : undefined,
    searches
  );
  if (walk.partial && searches)
    return { search: writableSearch(ctx, roots, transit) };
  return {
    listed: walk.organizations.filter(
      target => comparableDn(target.dn) !== transit
    ),
  };
}

/**
 * The search over the organizations of the branches the caller writes,
 * for a tree too wide to list (see {@link moveTargets}).
 *
 * @param ctx the console, as an action sees it
 * @param roots the branches the caller writes; the whole tree when none
 *   restricts it
 * @param transit the transit branch, as DNs are compared, if any
 * @returns what the picker asks as the operator types
 */
function writableSearch(
  ctx: ConsoleContext,
  roots: OrganizationNode[] | undefined,
  transit: string | undefined
): (query: string) => Promise<GroupAnswer> {
  const t = ctx.t;
  const language = ctx.translator().language;
  // The transit branch is no choice: searched, its matches were dropped.
  // Left out first, so that a branch the caller writes under it is not
  // taken as held by its answer.
  const writable = (roots ?? []).filter(
    root => comparableDn(root.dn) !== transit
  );
  // A branch under another the caller writes is in that one's answer, a
  // subtree search holding its base: it is not searched a second time.
  // Without roots, the top of the tree is searched.
  const searched: (string | undefined)[] = roots
    ? writable
        .filter(
          (root, index) =>
            !writable.some(
              (other, before) =>
                withinDn(root.dn, other.dn) &&
                (comparableDn(other.dn) !== comparableDn(root.dn) ||
                  before < index)
            )
        )
        .map(root => root.dn)
    : [undefined];
  return async (query: string): Promise<GroupAnswer> => {
    // A branch whose search failed hides nothing the others found: they
    // are offered, and the note says some are missing. Only when every
    // branch failed is the search a failure.
    const settled = await Promise.allSettled(
      searched.map(dn => ctx.api.organizationSearchRead(query, dn))
    );
    const answers = settled.flatMap(result =>
      result.status === 'fulfilled' ? [result.value] : []
    );
    const failed = settled.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected'
    );
    if (failed && answers.length === 0) throw failed.reason;
    // An organization two answers hold is offered once; the transit
    // branch, which the server finds among the others, is no choice.
    const seen = new Set<string>(transit ? [transit] : []);
    const choices = answers
      .flatMap(answer => answer.organizations)
      .filter(found => {
        const key = comparableDn(found.dn);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) =>
        a.label.localeCompare(b.label, language, {
          sensitivity: 'base',
          numeric: true,
        })
      )
      .map(found => ({
        dn: found.dn,
        name: found.label,
        label: found.label,
      }));
    // The server answers the first matches it found: the one looked for
    // may be among those it left out, which a longer text reaches. It
    // may as well be in a branch that could not be searched.
    const notes = [
      failed ? t('transit.searchFailedBranches') : '',
      answers.some(answer => answer.truncated)
        ? t('transit.searchTruncated')
        : '',
    ].filter(Boolean);
    return notes.length ? { choices, note: notes.join('. ') } : { choices };
  };
}
