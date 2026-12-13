/**
 * The card of one entry: its details, its relations, and what may be done
 * to it (#220, step 6).
 *
 * @module twake-directory-manager/views/entry
 */

import { MembersTable } from '../components/MembersTable';
import { EntityDetail } from '../components/EntityDetail';
import { administration } from '../console/administration';
import type { ConsoleContext } from '../console/context';
import { historySection } from '../console/history';
import { readMemberRows } from '../console/memberRows';
import { servicesSection } from '../console/services';
import { ruleNotice } from '../console/ruleGroups';
import { dnPath, rdnValue, readFailure } from '../format';
import { splitEntities } from '../rights';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';

/**
 * The page of `#/<entity>/<id>`. Made anew for each drawing: it holds
 * nothing from one to the next, the card it draws reading the entry again.
 * What the card offers — Edit, Delete, Change state…, Reset password,
 * Claim…, Rename…, Hand over, Add to a group…, Add members…, the ×s — is started
 * through the context, which draws the card again once it is done.
 */
export class EntryView {
  /** @param ctx the console, as a view sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * One entry, read-only, with its actions and its relations.
   *
   * @param main the console's main area
   * @param entity the entry's entity
   * @param id the entry's identifier, as the address names it
   * @param generation the ticket of the page, checked after each `await`
   */
  async render(
    main: HTMLElement,
    entity: EntityDescriptor,
    id: string,
    generation: number
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    if (ctx.rights().administersNothing()) {
      render(main, html`<p class="dc-empty">${t('scope.nothing')}</p>`);
      return;
    }
    render(main, html`<p class="dc-empty">${t('app.loading')}</p>`);
    const naming = ctx.pointerNames(entity);
    let entry: Entry;
    try {
      entry = await ctx.api.get(entity, id);
      if (!ctx.current(generation)) return;
    } catch (err) {
      if (!ctx.current(generation)) return;
      const failure = readFailure(err, ctx.translator());
      render(
        main,
        html`<p class="dc-empty${
          failure.gone || failure.refused ? '' : ' dc-error-block'
        }">${failure.message}</p>`
      );
      return;
    }

    render(
      main,
      html`
      <section class="dc-view">
        <header class="dc-view-header">
          <button type="button" class="dc-button" data-back>${t('app.back')}</button>
        </header>
        <div data-detail></div>
      </section>`
    );
    main
      .querySelector('[data-back]')
      ?.addEventListener('click', () => ctx.go(entity.key));

    // Read for an account only, and without holding the card: a server that
    // fails to tell leaves it drawn as if unlocked.
    const dn = entry.dn ? String(entry.dn) : undefined;
    const [named, relations, lock] = await Promise.all([
      naming,
      ctx.relations(entity, entry),
      entity.password && dn
        ? ctx.api.passwordPolicy.locks?.read(dn).catch(() => undefined)
        : undefined,
    ]);
    if (!ctx.current(generation)) return;
    // The members of a group, or of a flat entity holding some, are named,
    // addressed and told apart (#416). The card never depends on it: a
    // failure leaves the identifiers.
    if (relations && !relations.groups) {
      await readMemberRows(
        ctx,
        MembersTable.firstPage(relations.items, dn)
      ).catch(() => undefined);
      if (!ctx.current(generation)) return;
    }
    const rights = ctx.rights();
    const transit = rights.transitOf(entity, entry);
    const readOnly = rights.readsReferenceOnly(entity);
    // An entry attached to an organization is judged by it: a delegated
    // group's administrator manages its members, not the group itself, and
    // a reader of a branch changes nothing in it while writing another
    // (#424). Other entities keep the scope-wide answer.
    const canWrite =
      !readOnly &&
      (transit.rights?.write ??
        (entity.kind === 'group' || entity.organizationLink
          ? rights.writes(entity, entry)
          : rights.canWrite()));
    // The helpdesk of the account's organization: its password, its lock and
    // its state, nothing else (#424).
    const canHelp = !canWrite && rights.helps(entity, entry);
    const groups = relations?.groups && entry.dn ? relations.items : undefined;
    // A group's members, managed from its card as an account's groups are
    // from the account's: the whole form was the only way to change one.
    // Only a group has the routes that add and remove one member: a flat
    // entity's members, a team mailbox's, are saved with the whole entry.
    // A rule group's are the server's, which refuses a hand edit (#428).
    const rule = ruleNotice(ctx, entity, entry);
    const members =
      relations &&
      !relations.groups &&
      entity.kind === 'group' &&
      !rule &&
      rights.managesMembers(entity, entry)
        ? relations
        : undefined;
    if (members) for (const item of members.items) item.removable = true;
    // A delegated administrator of a rule group sees the members of their
    // organizations only, and none to change.
    const partial =
      !!rule &&
      rights.managesMembers(entity, entry) &&
      !rights.writes(entity, entry);
    const joins =
      !!groups &&
      rights.writes(entity, entry) &&
      !!ctx.api.groupSearch(ctx.entities());
    // Said on reference data only: a directory with no tree puts every
    // collection forward, and its accounts are no reference data.
    const reference = splitEntities(ctx.entities()).reference.includes(entity);
    const notice =
      readOnly && reference
        ? ctx.t('reference.readOnly')
        : members && !rights.writes(entity, entry)
          ? ctx.t('group.delegatedMembers')
          : rule && partial
            ? `${rule} ${ctx.t('rule.partial')}`
            : rule;
    const canDelete = !readOnly && rights.deletes(entity, entry);
    const detail: EntityDetail = new EntityDetail({
      report: ctx.report,
      entity,
      entry,
      // Who administers it, and what the caller may do to it (#422); not
      // reference data, which no organization holds.
      administration: reference
        ? undefined
        : administration(ctx, entity, entry, {
            write: canWrite,
            delete: canDelete,
            help: canHelp,
            members: !!members && !canWrite,
          }),
      translator: ctx.translator(),
      canWrite,
      canHelp,
      canDelete,
      notice,
      inTransit: transit.inTransit,
      // Whom it is handed over to, and the note left with it (#421).
      addressee: {
        path:
          transit.target &&
          dnPath(
            transit.target,
            ctx.api.organizationRoot,
            ctx.api.organizationPathSeparator
          ),
        note: transit.note,
      },
      onClaim: transit.claim
        ? (): void =>
            background(
              () =>
                ctx.claim(
                  entity,
                  id,
                  ctx.personName(entity, entry, id),
                  transit.target
                ),
              'claim',
              ctx.report
            )
        : undefined,
      onHandOver: transit.handOver
        ? (): void =>
            background(
              () => ctx.handOver(entity, id, entry),
              'handOver',
              ctx.report
            )
        : undefined,
      // Where the server renames and the caller may change it (#410).
      onRename:
        !readOnly && rights.renames(entity, entry)
          ? (): void => ctx.rename(entity, id, entry)
          : undefined,
      pointerLabel: named,
      relations,
      // Accounts and groups: reference data's changes are no one's
      // business here (#419)
      history:
        entity.kind === 'group' || !reference
          ? historySection(ctx, dn)
          : undefined,
      // An account's Twake services, where the server tells them (#420)
      services: servicesSection(ctx, entity, entry, reference, canWrite),
      readMembers: (items): Promise<void> => readMemberRows(ctx, items),
      onEdit: (): void => {
        background(() => ctx.openForm(entity, entry), 'openForm', ctx.report);
      },
      onDelete: (): void => {
        background(
          () => ctx.deleteEntry(entity, id, entry, canWrite),
          'confirmDelete',
          ctx.report
        );
      },
      onStatus: (): void => {
        background(
          () => ctx.changeState(entity, id, entry),
          'changeState',
          ctx.report
        );
      },
      lock,
      // Named to whoever manages the policies, who may change it (#426).
      policyName:
        lock?.policy && rights.managesPolicies()
          ? rdnValue(lock.policy)
          : undefined,
      // Only where the server acts on the dates (#427): elsewhere a
      // deletion date is a note, and the card does not promise it.
      scheduled: ctx.api.lifecycle.served
        ? ctx.api.lifecycle.dates(entity)
        : undefined,
      onUnlock:
        (canWrite || canHelp) && dn && ctx.api.passwordPolicy.locks?.unlocks
          ? (): void =>
              background(
                () => ctx.unlockAccount(entity, dn, detail.heading(), entry),
                'unlock',
                ctx.report
              )
          : undefined,
      onResetPassword: (): void => {
        background(
          () => ctx.resetPassword(entity, id, entry),
          'resetPassword',
          ctx.report
        );
      },
      relationHref: (dn: string, primaryOnly?: boolean): string | undefined =>
        ctx.relationHref(dn, primaryOnly),
      onAddToGroups:
        groups && joins
          ? (): void =>
              ctx.addToGroups(
                entry,
                detail.heading(),
                groups.map(group => group.id)
              )
          : undefined,
      onLeaveGroup: groups
        ? (dn: string): Promise<void> =>
            ctx.leaveGroup(entry, detail.heading(), dn)
        : members
          ? (dn: string): Promise<void> =>
              ctx.removeMember(entity, id, detail.heading(), dn)
          : undefined,
      onAddMembers:
        members && ctx.api.memberSearch('members', ctx.entities())
          ? (): void =>
              ctx.addMembers(
                entity,
                entry,
                id,
                detail.heading(),
                members.items.map(item => item.id)
              )
          : undefined,
    });
    detail.render(
      main.querySelector<HTMLElement>('[data-detail]') as HTMLElement
    );
    ctx.titlePage(detail.heading());
  }
}
