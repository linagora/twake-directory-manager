/**
 * _Who administers this_, folded on an account's, a group's and an
 * organization's card (#422): the organizations holding the entry, from its
 * own up to the top, and who holds a role on each, each holder once in the
 * strongest role along the chain; for a group delegating the management of
 * its members, who manages them from each organization it names; and what
 * the caller may do to it.
 *
 * Read when the fold is opened, in one request
 * (`GET /authz/delegations?entry=`), one more for each organization a group
 * delegates to (`base=`), and the holders' names. Everything is read as the
 * caller: the organizations above their reach are said to be there, not
 * named. A group's members are never read: a delegating group grants its
 * members nothing.
 *
 * Who manages a delegating group's members, as ldap-rest's `authzLinid1`
 * rules it: an administrator named on an organization lying in the
 * delegated one — that one or one below it — adds and removes the members
 * attached under their own organization. An administrator named only above
 * it gets nothing through the delegation (they write the group, or not, as
 * any group), nor do the helpdesk and the readers, who write nothing.
 *
 * @module twake-directory-manager/console/administration
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import {
  DELEGATIONS_LIMIT,
  organizationsCut,
  ROLES,
  roleOf,
  type DelegatedOrganization,
  type Delegations,
  type Holders,
  type Role,
} from '../api/delegations';
import {
  comparableDn,
  dnPath,
  entryValue,
  readFailure,
  withinDn,
} from '../format';
import { html, render, type SafeHtml } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';
import type { ConsoleContext } from './context';
import {
  holderMarkup,
  holderOf,
  readHolders,
  roleLabel,
  type Holder,
} from './holders';

/**
 * What the caller may do to the entry, as its card offers it: said under
 * _You_, from the scope the console holds.
 */
export interface OwnRights {
  write: boolean;
  delete: boolean;
  /** The helpdesk of the account (#424) */
  help?: boolean;
  /** Its members, from the caller's own organizations, through a delegation */
  members?: boolean;
  /** An organization: what it holds, as a branch the caller writes */
  holds?: boolean;
}

/** One organization of the chain, and the holders said under it. */
interface Step {
  label: string;
  holders: { dn: string; role: Role }[];
}

/**
 * The fold's reader, or none when the console does not offer it: the
 * server names no role holders, or the entry has no DN.
 *
 * @param ctx the console
 * @param entity the entry's entity
 * @param entry the entry, as read
 * @param own what the caller may do to it
 * @returns what fills the fold when opened, settled true once read
 */
export function administration(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  entry: Entry,
  own: OwnRights
): ((body: HTMLElement) => Promise<boolean>) | undefined {
  const dn = entry.dn ? String(entry.dn) : '';
  if (!dn || !ctx.rights().seesAdministrators()) return undefined;
  return body => fill(ctx, entity, entry, dn, own, body);
}

/** An organization by its path, from the answer or from its DN. */
function pathOf(
  ctx: ConsoleContext,
  organization: { dn: string; path?: string; name?: string }
): string {
  return (
    organization.path ||
    dnPath(
      organization.dn,
      ctx.api.organizationRoot,
      ctx.api.organizationPathSeparator
    )
  );
}

/**
 * The organizations of the chain, each holder said once, under the nearest
 * organization naming them in their strongest role.
 *
 * @param chain the answer, organizations from the entry's own up
 * @returns the organizations naming someone, in chain order
 */
export function chainSteps(
  chain: Delegations,
  label: (organization: Delegations['organizations'][number]) => string
): Step[] {
  const said = new Set<string>();
  const effective: Holders | undefined = chain.effective;
  const steps: Step[] = [];
  for (const organization of chain.organizations) {
    const holders: Step['holders'] = [];
    for (const role of ROLES)
      for (const holder of organization[role]) {
        const key = comparableDn(holder);
        if (said.has(key)) continue;
        if (effective && roleOf(effective, holder) !== role) continue;
        said.add(key);
        holders.push({ dn: holder, role });
      }
    if (holders.length) steps.push({ label: label(organization), holders });
  }
  return steps;
}

/** Read what the fold says, and draw it: false when the read failed. */
async function fill(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  entry: Entry,
  dn: string,
  own: OwnRights,
  body: HTMLElement
): Promise<boolean> {
  const t = ctx.t;
  render(body, html`<p class="dc-muted">${t('app.loading')}</p>`);
  const delegated = groupDelegations(entity, entry);
  let chain: Delegations;
  let delegations: Delegations[];
  try {
    [chain, delegations] = await Promise.all([
      ctx.api.delegations({ entry: dn }),
      // A subtree the caller does not read answers empty lists, as one
      // naming no administrator: the server tells them apart to nobody.
      Promise.all(
        delegated.map(organization =>
          ctx.api.delegations({ base: organization, limit: DELEGATIONS_LIMIT })
        )
      ),
    ]);
  } catch (err) {
    const failure = readFailure(err, ctx.translator());
    render(
      body,
      html`<p class="dc-muted${failure.refused || failure.gone ? '' : ' dc-error-block'}">${
        failure.message
      }</p>${ownMarkup(t, own)}`
    );
    return false;
  }
  const steps = chainSteps(chain, organization => pathOf(ctx, organization));
  const managed = delegated.map((organization, index) => ({
    label: pathOf(ctx, { dn: organization }),
    managers: delegatedManagers(organization, delegations[index]).map(
      managing => ({ ...managing, label: pathOf(ctx, managing.organization) })
    ),
  }));
  const { holders, failed } = await readHolders(ctx, [
    ...steps.flatMap(step => step.holders.map(holder => holder.dn)),
    ...managed.flatMap(item =>
      item.managers.flatMap(managing => managing.admins)
    ),
  ]);
  const named = (holder: string): Holder => holderOf(holders, holder);
  const truncated = delegatedCut(delegations);
  render(
    body,
    html`<div class="dc-who" data-who>
      <h4>${t('who.chain')}</h4>
      ${
        steps.length
          ? html`<ol class="dc-who-chain">${steps.map(
              step => html`<li data-who-organization>
                <span class="dc-who-organization">${step.label}</span>
                <ul>${step.holders.map(
                  holder =>
                    html`<li data-who-holder>${holderMarkup(
                      t,
                      named(holder.dn)
                    )} <span class="dc-muted">— ${roleLabel(t, holder.role)}</span></li>`
                )}</ul>
              </li>`
            )}</ol>`
          : html`<p class="dc-muted" data-who-none>${t('who.none')}</p>`
      }
      ${
        chain.enclosing
          ? html`<p class="dc-muted" data-who-enclosing>${t('who.enclosing')}</p>`
          : ''
      }
      ${failed ? html`<p class="dc-muted">${t('who.unread')}</p>` : ''}
      ${
        managed.length
          ? html`<h4>${t('who.delegated')}</h4>
            <p class="dc-muted">${t('who.delegatedIntro')}</p>
            <ul class="dc-who-delegated">${managed.flatMap(item =>
              item.managers.length
                ? item.managers.map(
                    managing => html`<li data-who-delegated>
                      <span class="dc-who-organization">${managing.label}</span>: ${managersMarkup(
                        t,
                        managing.admins.map(named)
                      )}</li>`
                  )
                : [
                    html`<li data-who-delegated>
                      <span class="dc-who-organization">${item.label}</span>: <span class="dc-muted">${t(
                        'who.noManager'
                      )}</span></li>`,
                  ]
            )}</ul>
            ${
              truncated
                ? html`<p class="dc-muted">${t('who.delegatedTruncated', {
                    count: DELEGATIONS_LIMIT,
                  })}</p>`
                : ''
            }`
          : ''
      }
      ${ownMarkup(t, own)}
    </div>`
  );
  return true;
}

/** The organizations a group delegates the management of its members to. */
function groupDelegations(entity: EntityDescriptor, entry: Entry): string[] {
  if (entity.kind !== 'group') return [];
  const attribute = roleAttribute(entity.schema, 'groupAdminOrganizations');
  const value = attribute ? entryValue(entry, attribute) : undefined;
  return (Array.isArray(value) ? value : value ? [value] : []).map(String);
}

/**
 * Whether the organizations read under a delegated one may be cut short. An
 * answer over a subtree also lists the groups delegating within or above it,
 * and says it was cut when those reach the limit too: only the organizations
 * count here.
 *
 * @param answers what the server answered for each delegated organization
 * @returns true when one of them may have left organizations out
 */
export function delegatedCut(answers: Delegations[]): boolean {
  return answers.some(answer => organizationsCut(answer, DELEGATIONS_LIMIT));
}

/**
 * Who manages a delegating group's members from one organization it names:
 * the administrators named on it or on an organization below it, each for
 * the members attached under their own organization. Not an administrator
 * named only above it, nor a helpdesk or a reader, who write nothing.
 *
 * @param delegated the organization the group names
 * @param answer who holds a role over its subtree
 * @returns the organizations of the subtree naming an administrator, with them
 */
export function delegatedManagers(
  delegated: string,
  answer: Delegations
): { organization: DelegatedOrganization; admins: string[] }[] {
  return answer.organizations
    .filter(
      organization =>
        organization.admins.length > 0 && withinDn(organization.dn, delegated)
    )
    .map(organization => ({ organization, admins: organization.admins }));
}

/** The administrators managing members from one organization. */
function managersMarkup(
  t: (key: string) => string,
  managers: Holder[]
): SafeHtml {
  return html`${managers.map(
    (holder, index) =>
      html`${index ? ', ' : ''}<span data-who-manager>${holderMarkup(
        t,
        holder
      )}</span>`
  )}`;
}

/** What the caller may do to the entry. */
function ownMarkup(t: (key: string) => string, own: OwnRights): SafeHtml {
  const lines = [
    own.write ? 'who.you.write' : '',
    own.delete ? 'who.you.delete' : '',
    own.holds ? 'who.you.holds' : '',
    own.help ? 'who.you.help' : '',
    own.members ? 'who.you.members' : '',
  ].filter(Boolean);
  return html`<h4>${t('who.you')}</h4>
    <ul class="dc-who-own" data-who-own>${(lines.length
      ? lines
      : ['who.you.read']
    ).map(key => html`<li>${t(key)}</li>`)}</ul>`;
}
