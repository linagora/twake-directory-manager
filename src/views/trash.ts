/**
 * The Deleted items page (#423): what a deletion moved to ldap-rest's trash,
 * listed to whoever could write it where it was deleted from, with Restore
 * and Delete for good on each row.
 *
 * @module twake-directory-manager/views/trash
 */

import type { TrashedEntry } from '../api/trash';
import type { ConsoleContext } from '../console/context';
import {
  attributeLabel,
  comparableDn,
  formatDate,
  parentDn,
  readFailure,
  rdnValue,
  withinDn,
} from '../format';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Refusal } from '../types';
import { dataTable } from '../ui/table';

const DAY_MS = 86_400_000;

/**
 * The page of `#/deleted-items`, drawn for a caller who writes somewhere on
 * a server that serves the trash. It holds nothing between two drawings.
 */
export class TrashView {
  /** The ticket of the page drawn, so that a restore ended elsewhere opens nothing */
  private generation = 0;
  /** A restore or a purge under way: a second click waits for it to end */
  private busy = false;

  /** @param ctx the console, as a view sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Draw the trashed entries.
   *
   * @param main the console's main area
   * @param generation the ticket of the page, checked after each `await`
   */
  async render(main: HTMLElement, generation: number): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const trash = ctx.api.trash;
    this.generation = generation;
    ctx.titlePage(t('nav.trash'));
    render(
      main,
      html`
      <section class="dc-view">
        <header class="dc-view-header">
          <h1 id="dc-trash-title">${t('nav.trash')}</h1>
        </header>
        <p class="dc-view-notice">${t('trash.intro', {
          count: trash.retentionDays,
        })}</p>
        <div data-list><p class="dc-empty">${t('app.loading')}</p></div>
      </section>`
    );
    const holder = main.querySelector<HTMLElement>(
      '[data-list]'
    ) as HTMLElement;
    let entries: TrashedEntry[];
    let truncated: boolean;
    try {
      ({ entries, truncated } = await trash.list());
    } catch (err) {
      if (!ctx.current(generation)) return;
      const failure = readFailure(err, ctx.translator());
      render(
        holder,
        html`<p class="dc-empty${
          failure.refused ? '' : ' dc-error-block'
        }">${failure.message}</p>`
      );
      return;
    }
    if (!ctx.current(generation)) return;
    if (entries.length === 0) {
      render(holder, html`<p class="dc-empty">${t('trash.empty')}</p>`);
      return;
    }
    // Newest first: the deletion just regretted is the one looked for.
    entries.sort((a, b) =>
      (b.deletedAt ?? '').localeCompare(a.deletedAt ?? '')
    );
    const language = ctx.translator().language;
    const day = (value?: string): string =>
      value ? formatDate(value, language) : '—';
    const purgedOn = (value?: string): string | undefined => {
      const time = value ? Date.parse(value) : NaN;
      return Number.isNaN(time)
        ? undefined
        : new Date(time + trash.retentionDays * DAY_MS).toISOString();
    };
    // The column only when the server recorded who deleted something.
    const byWhom = entries.some(entry => entry.deletedBy);
    render(
      holder,
      html`${dataTable({
        className: 'dc-trash-table',
        name: { labelledBy: 'dc-trash-title' },
        columns: [
          { heading: t('trash.column.name') },
          { heading: t('trash.column.kind') },
          { heading: t('trash.column.from') },
          { heading: t('trash.column.deletedAt') },
          ...(byWhom ? [{ heading: t('trash.column.deletedBy') }] : []),
          { heading: t('trash.column.purgedOn') },
          { heading: t('trash.column.actions'), hidden: true },
        ],
        rows: entries.map((entry, index) => {
          const name = nameOf(entry);
          return html`<tr data-trashed="${entry.id}">
            <td>${name}${
              entry.mail ? html`<div class="dc-muted">${entry.mail}</div>` : ''
            }</td>
            <td>${t(kindKey(entry))}</td>
            <td>${placeOf(entry)}</td>
            <td>${day(entry.deletedAt)}</td>
            ${byWhom ? html`<td>${entry.deletedBy ?? '—'}</td>` : ''}
            <td>${day(purgedOn(entry.deletedAt))}</td>
            <td class="dc-trash-actions">
              <button type="button" class="dc-button" data-restore="${index}"
                aria-label="${t('trash.restoreLabel', { name })}">${t('trash.restore')}</button>
              <button type="button" class="dc-button dc-button-destructive" data-purge="${index}"
                aria-label="${t('trash.purgeLabel', { name })}">${t('trash.purge')}</button>
            </td>
          </tr>`;
        }),
      })}${
        truncated
          ? html`<p class="dc-muted">${t('trash.truncated', {
              count: entries.length,
            })}</p>`
          : ''
      }`
    );
    for (const button of Array.from(
      holder.querySelectorAll<HTMLElement>('[data-restore]')
    )) {
      const entry = entries[Number(button.dataset.restore)];
      button.addEventListener('click', () =>
        background(
          () => this.alone(() => this.restore(entry)),
          'restoreTrashed',
          ctx.report
        )
      );
    }
    for (const button of Array.from(
      holder.querySelectorAll<HTMLElement>('[data-purge]')
    )) {
      const entry = entries[Number(button.dataset.purge)];
      button.addEventListener('click', () =>
        background(
          () => this.alone(() => this.purge(entry)),
          'purgeTrashed',
          ctx.report
        )
      );
    }
  }

  /** Run a restore or a purge unless one is under way. */
  private async alone(work: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await work();
    } finally {
      this.busy = false;
    }
  }

  /**
   * Restore an entry, asked first. Back into the organization it was
   * attached to when that one is still there and the caller writes it;
   * otherwise the caller chooses another, or the server would put the entry
   * back with a link to an organization gone.
   */
  private async restore(entry: TrashedEntry): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const name = nameOf(entry);
    const linked =
      !!entry.organization && !!this.entityOf(entry)?.organizationLink;
    if (linked) {
      let there: boolean;
      try {
        there = await this.stillManaged(entry.organization as string);
      } catch (err) {
        ctx.toast(readFailure(err, ctx.translator()).message, true);
        return;
      }
      if (!there) return this.chooseOrganization(entry, name);
    }
    const trash = ctx.api.trash;
    if (
      !(await ctx.dialog.confirm({
        title: t('trash.restoreTitle', { name }),
        lines: [
          entry.organization
            ? t('trash.restoreInto', {
                name,
                organization: rdnValue(entry.organization),
              })
            : t('trash.restoreBack', { name }),
          t(
            trash.restoresMemberships
              ? 'trash.membershipsBack'
              : 'trash.membershipsLost'
          ),
        ],
        action: t('trash.restoreButton'),
        reversible: true,
      }))
    )
      return;
    await this.send(entry, name);
  }

  /**
   * Whether the organization is still there for the caller to restore into:
   * one they no longer write would be refused by the server, one deleted
   * would leave the entry linked to nothing.
   *
   * @param dn the organization
   */
  private async stillManaged(dn: string): Promise<boolean> {
    if (!this.ctx.rights().writesWithin(dn)) return false;
    try {
      await this.ctx.api.organization(dn);
      return true;
    } catch (err) {
      if ((err as { status?: number }).status === 404) return false;
      throw err;
    }
  }

  /** Restore into an organization the caller chooses among theirs. */
  private async chooseOrganization(
    entry: TrashedEntry,
    name: string
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const rights = ctx.rights();
    const transit = rights.transit ? comparableDn(rights.transit) : undefined;
    let targets: { dn: string; label: string }[];
    try {
      targets = (
        await ctx.api.organizationOptions(
          rights.restricted ? rights.claimRoots() : undefined
        )
      ).filter(
        target =>
          rights.writesWithin(target.dn) && comparableDn(target.dn) !== transit
      );
    } catch (err) {
      ctx.toast(readFailure(err, ctx.translator()).message, true);
      return;
    }
    ctx.panel.open(t('trash.restoreTitle', { name }), body => {
      const why = t('trash.chooseOrganization', {
        name,
        organization: rdnValue(entry.organization as string),
      });
      if (targets.length === 0) {
        render(
          body,
          html`<p>${why}</p><p class="dc-empty">${t('trash.noTarget')}</p>`
        );
        return;
      }
      render(
        body,
        html`
        <form class="dc-form">
          <p>${why}</p>
          <div class="dc-field">
            <label for="dc-restore-target">${t('trash.target')}</label>
            <select id="dc-restore-target" class="dc-input">
              ${targets.map(
                target =>
                  html`<option value="${target.dn}">${target.label}</option>`
              )}
            </select>
          </div>
          <div class="dc-form-actions">
            <button type="button" class="dc-button" data-cancel>${t('app.cancel')}</button>
            <button type="submit" class="dc-button dc-button-primary">${t(
              'trash.restoreButton'
            )}</button>
          </div>
        </form>`
      );
      body
        .querySelector('[data-cancel]')
        ?.addEventListener('click', () => ctx.panel.close());
      body.querySelector('form')?.addEventListener('submit', event => {
        event.preventDefault();
        const chosen =
          body.querySelector<HTMLSelectElement>('#dc-restore-target')?.value;
        if (!chosen) return;
        ctx.panel.close(true);
        background(
          () => this.alone(() => this.send(entry, name, chosen)),
          'restoreTrashed',
          ctx.report
        );
      });
    });
  }

  /** Ask the server for the restore, then open the entry restored. */
  private async send(
    entry: TrashedEntry,
    name: string,
    organization?: string
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    let restored: string;
    try {
      restored = await ctx.api.trash.restore(entry.id, organization);
    } catch (err) {
      ctx.toast(this.refusal(err, entry, name), true);
      return;
    }
    ctx.toast(t('trash.restored', { name }));
    // Left for another page meanwhile, the caller stays there.
    if (!ctx.current(this.generation)) return;
    const href = ctx.relationHref(restored);
    if (href) ctx.go(href.replace(/^#\//, ''));
    else await ctx.refresh();
  }

  /** Delete an entry for good, asked first. */
  private async purge(entry: TrashedEntry): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const name = nameOf(entry);
    if (
      !(await ctx.dialog.confirm({
        title: t('trash.purgeTitle', { name }),
        lines: [t('delete.irreversible')],
        action: t('trash.purge'),
      }))
    )
      return;
    try {
      await ctx.api.trash.purge(entry.id);
    } catch (err) {
      ctx.toast(readFailure(err, ctx.translator()).message, true);
      return;
    }
    ctx.toast(t('trash.purged', { name }));
    await ctx.refresh();
  }

  /**
   * Why a restore was refused, in words: a link naming an entry deleted
   * since (`missingTarget`, linagora/ldap-rest#946), named by its field and
   * the value of its RDN; a value a live entry took since the deletion, which
   * the server names; or its place taken.
   */
  private refusal(err: unknown, entry: TrashedEntry, name: string): string {
    const t = this.ctx.t;
    const { status, refusal } = err as { status?: number; refusal?: Refusal };
    if (status !== 409) return readFailure(err, this.ctx.translator()).message;
    if (refusal?.code === 'missingTarget' && refusal.value) {
      const attribute = refusal.attribute ?? '';
      const found = Object.entries(
        this.entityOf(entry)?.schema.attributes ?? {}
      ).find(([key]) => key.toLowerCase() === attribute.toLowerCase());
      return t('trash.missingTarget', {
        name,
        value: rdnValue(refusal.value),
        field: found
          ? attributeLabel(found[0], found[1], this.ctx.translator().language)
          : attribute,
      });
    }
    return refusal?.value
      ? t('trash.taken', { value: refusal.value })
      : t('trash.placeTaken', { name });
  }

  /** The entity the entry was deleted from: the one whose base holds it. */
  private entityOf(entry: TrashedEntry): EntityDescriptor | undefined {
    return this.ctx
      .entities()
      .find(
        entity =>
          entity.kind !== 'organization' &&
          !!entity.base &&
          withinDn(entry.originalDn, entity.base)
      );
  }
}

/** What an entry is called: its name, else the value of its RDN. */
function nameOf(entry: TrashedEntry): string {
  return entry.displayName || rdnValue(entry.originalDn);
}

/** Where an entry was deleted from: its organization, else its branch. */
function placeOf(entry: TrashedEntry): string {
  if (entry.organization) return rdnValue(entry.organization);
  const parent = parentDn(entry.originalDn);
  return parent ? rdnValue(parent) : '—';
}

/** What an entry was: a trash that watches every branch keeps organizations too. */
function kindKey(entry: TrashedEntry): string {
  if (entry.kind === 'group') return 'trash.kind.group';
  if (entry.kind === 'organization') return 'trash.kind.organization';
  return 'trash.kind.account';
}
