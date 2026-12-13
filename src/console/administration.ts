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
 * delegates to, and the holders' names. Everything is read as the caller:
 * the organizations above their reach are said to be there, not named. A
 * group's members are never read: a delegating group grants its members
 * nothing.
 *
 * @module twake-directory-manager/console/administration
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import {
  ROLES,
  roleOf,
  type Delegations,
  type Holders,
  type Role,
} from '../api/delegations';
import { comparableDn, dnPath, entryValue, readFailure } from '../format';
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
 * @returns what fills the fold, the first time it is opened
 */
export function administration(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  entry: Entry,
  own: OwnRights
): ((body: HTMLElement) => Promise<void>) | undefined {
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

/** Read what the fold says, and draw it. */
async function fill(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  entry: Entry,
  dn: string,
  own: OwnRights,
  body: HTMLElement
): Promise<void> {
  const t = ctx.t;
  render(body, html`<p class="dc-muted">${t('app.loading')}</p>`);
  const delegated = groupDelegations(entity, entry);
  let chain: Delegations;
  let delegations: (Delegations | null)[];
  try {
    [chain, delegations] = await Promise.all([
      ctx.api.delegations({ entry: dn }),
      // An organization the caller does not read answers 404: said so.
      Promise.all(
        delegated.map(organization =>
          ctx.api.delegations({ entry: organization }).catch(() => null)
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
    return;
  }
  const steps = chainSteps(chain, organization => pathOf(ctx, organization));
  const managers = delegations.map(answer => answer?.effective?.admins ?? []);
  const { holders, failed } = await readHolders(ctx, [
    ...steps.flatMap(step => step.holders.map(holder => holder.dn)),
    ...managers.flat(),
  ]);
  const named = (holder: string): Holder => holderOf(holders, holder);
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
        delegated.length
          ? html`<h4>${t('who.delegated')}</h4>
            <ul class="dc-who-delegated">${delegated.map(
              (organization, index) => html`<li data-who-delegated>
                <span class="dc-who-organization">${pathOf(ctx, {
                  dn: organization,
                })}</span>: ${delegatedMarkup(
                  t,
                  delegations[index],
                  managers[index].map(named)
                )}</li>`
            )}</ul>`
          : ''
      }
      ${ownMarkup(t, own)}
    </div>`
  );
}

/** The organizations a group delegates the management of its members to. */
function groupDelegations(entity: EntityDescriptor, entry: Entry): string[] {
  if (entity.kind !== 'group') return [];
  const attribute = roleAttribute(entity.schema, 'groupAdminOrganizations');
  const value = attribute ? entryValue(entry, attribute) : undefined;
  return (Array.isArray(value) ? value : value ? [value] : []).map(String);
}

/** Who manages a delegating group's members from one organization. */
function delegatedMarkup(
  t: (key: string) => string,
  answer: Delegations | null,
  managers: Holder[]
): SafeHtml {
  if (!answer)
    return html`<span class="dc-muted">${t('who.unreadable')}</span>`;
  if (!managers.length)
    return html`<span class="dc-muted">${t('who.noManager')}</span>`;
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
