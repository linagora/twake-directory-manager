/**
 * What the header's search box looks through (#414): the accounts, the
 * groups and the organizations, each kind asked on its own. A team mailbox
 * kept as a group, in the groups' branch, is found among the groups; one
 * kept as an entity of its own, and the reference data, are left to their
 * lists.
 *
 * @module twake-directory-manager/console/search
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import { attachedEntity } from '../components/AttachedTables';
import {
  SEARCH_SHOWN,
  type SearchAnswer,
  type SearchSection,
} from '../components/GlobalSearch';
import { everyFieldScope, rdnValue } from '../format';
import type { EntityDescriptor, OrganizationNode } from '../types';
import type { ConsoleContext } from './context';

/**
 * The kinds the header's box searches, none for a caller who administers
 * nothing: the server would refuse each, and the box is not drawn.
 *
 * The server holds each search to what the caller reads, as it holds the
 * lists: nothing is judged here.
 *
 * @param ctx the console
 * @returns the accounts, the groups and the organizations, those the
 *   directory serves
 */
export function searchSections(ctx: ConsoleContext): SearchSection[] {
  if (ctx.rights().administersNothing()) return [];
  const entities = ctx.entities();
  // The accounts are what hangs on the tree without members; the groups,
  // the entity of groups itself, with whatever it holds (the team mailboxes
  // of a deployment keeping them as groups), not a flat entity holding
  // members.
  const people = attachedEntity(entities, 'people');
  const groups = attachedEntity(entities, 'groups');
  const sections: SearchSection[] = [];
  if (people?.organizationLink)
    sections.push(listed(ctx, people, ctx.t('search.people')));
  if (groups?.kind === 'group')
    sections.push(listed(ctx, groups, ctx.t('groups.section')));
  if (
    ctx.api.searchesOrganizations &&
    entities.some(entity => entity.kind === 'organization')
  )
    sections.push(organizations(ctx));
  return sections;
}

/**
 * A kind searched as its list searches it, in every field but the
 * department path, asked one more match than shown: a sixth says there are
 * others, for "See all", which opens the list on the same search. The
 * server bounds the accounts; it reads the groups whole (ldap-rest 2.11.0
 * ignores `limit` there), so they are asked for what the drop-down shows
 * only, and a broad match brings no member lists.
 */
function listed(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  heading: string
): SearchSection {
  const scope = everyFieldScope(entity);
  const shown =
    entity.kind === 'group'
      ? [
          ...new Set(
            [
              entity.mainAttribute,
              ...['displayName', 'primaryEmail', 'organizationPath'].map(role =>
                roleAttribute(entity.schema, role)
              ),
            ].filter((name): name is string => !!name)
          ),
        ]
      : undefined;
  return {
    heading,
    search: async (query: string): Promise<SearchAnswer> => {
      const { entries, truncated } = await ctx.api.listBounded(
        entity,
        query,
        scope,
        SEARCH_SHOWN + 1,
        shown
      );
      return {
        hits: Object.entries(entries).map(([id, entry]) => ({
          name: ctx.personName(entity, entry, id),
          detail:
            ctx.roleValue(entity, entry, 'primaryEmail') ??
            ctx.roleValue(entity, entry, 'organizationPath'),
          path: `${entity.key}/${encodeURIComponent(id)}`,
        })),
        more: truncated,
      };
    },
    seeAll: {
      label: ctx.t('search.seeAll', { list: ctx.plural(entity) }),
      open: (query: string): void => ctx.openList(entity, { search: query }),
    },
  };
}

/**
 * The organizations, searched from the caller's own top as the tree's
 * filter searches them: the server roots a local administrator's tree at
 * their branch. The top is read once, and again after a failure. Shown are
 * the first five by path among what the server answered (its first 50);
 * with no list to see the others in, the section says there are more.
 */
function organizations(ctx: ConsoleContext): SearchSection {
  let top: Promise<OrganizationNode | null> | undefined;
  return {
    heading: ctx.t('tree.title'),
    moreNote: ctx.t('search.moreOrganizations'),
    search: async (query: string): Promise<SearchAnswer> => {
      top ??= ctx.api.organizationTop().catch((err: unknown) => {
        top = undefined;
        throw err;
      });
      const root = await top;
      if (!root) return { hits: [], more: false };
      const found = await ctx.api.organizationSearchRead(
        query,
        root.dn,
        SEARCH_SHOWN
      );
      return {
        hits: found.organizations.map(({ dn, label }) => {
          const name = rdnValue(dn);
          return {
            name,
            detail: label !== name ? label : undefined,
            path: `organizations/${encodeURIComponent(dn)}`,
          };
        }),
        more: found.truncated,
      };
    },
  };
}
