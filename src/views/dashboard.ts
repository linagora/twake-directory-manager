/**
 * The Overview: who is signed in, the entities with what may be done to them,
 * the reference data, what waits in transit, what the server will disable
 * or delete soon, and the accounts locked or whose password expires soon —
 * the page answering "what am I allowed to do here?" (#220, step 6, last
 * view).
 *
 * @module twake-directory-manager/views/dashboard
 */

import type { UpcomingEntry } from '../api/lifecycle';
import {
  lockedByFailures,
  type ListedAccount,
  type Listing,
} from '../api/passwordPolicy';
import { AttachedTables } from '../components/AttachedTables';
import { EntityForm } from '../components/EntityForm';
import type { ConsoleContext } from '../console/context';
import { POLICIES_KEY } from '../console/route';
import { initial } from '../console/shell';
import { EntityList } from '../components/EntityList';
import {
  expiringSection,
  lockedSection,
  LISTED_ROWS,
  type WatchedRow,
  type WatchList,
} from '../components/passwordWatch';
import {
  beforeToday,
  comparableDn,
  dnPath,
  formatDate,
  parseDay,
  rdnValue,
  readFailure,
} from '../format';
import { splitEntities } from '../rights';
import { background } from '../shared/background';
import { html, render, type SafeHtml } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';
import { dataTable } from '../ui/table';

/** How far ahead _Upcoming_ looks, in days: a month, as the product decided (#427). */
const UPCOMING_DAYS = 30;

/**
 * A row of _Locked accounts_ or _Passwords expiring soon_, with the account
 * as its actions take it: its entity, and the entry its rights are judged on.
 */
interface Watched<T extends ListedAccount> extends WatchedRow<T> {
  entity?: EntityDescriptor;
  entry?: Entry;
}

/** A disable or a deletion the server will make, as _Upcoming_ lists it. */
interface Scheduled {
  item: UpcomingEntry;
  entity: EntityDescriptor;
  kind: 'disable' | 'deletion';
  /** The date, as stored */
  date: string;
  /** The attribute holding it, which Postpone… and Cancel write */
  attribute: string;
  /** Whether the caller may change the account */
  writes: boolean;
}

/**
 * The Overview of `#/`, drawn from the context the console gives each view.
 * It holds nothing between drawings: the transit and upcoming sections are
 * read again when the page is drawn again.
 */
export class DashboardView {
  /**
   * A Postpone…, a Cancel or a row's Unlock under way: a second click waits
   * for it to end
   */
  private busy = false;

  /**
   * @param ctx the console, as a view sees it
   */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Draw the Overview and read what waits in transit.
   *
   * @param main the console's main area
   * @param generation the ticket of the page, checked after each `await`
   */
  render(main: HTMLElement, generation: number): void {
    const { ctx } = this;
    const t = ctx.t;
    ctx.titlePage(t('nav.dashboard'));
    // What waits in transit goes first, once read: it is what may need
    // doing today; then what the server will disable or delete soon, then
    // the accounts locked and the passwords expiring soon (#426), for whoever
    // lifts a lock or sets a password in a branch.
    const upcoming = ctx.api.lifecycle.served;
    const rights = ctx.rights();
    const watched = rights.watchesPasswords();
    const { listsLocked, listsExpiring } = ctx.api.passwordPolicy;
    const sections = rights.administersNothing()
      ? [this.noRightsMarkup()]
      : [
          html`<div data-transit-waiting></div>`,
          upcoming ? html`<div data-upcoming></div>` : '',
          watched && listsLocked ? html`<div data-locked-accounts></div>` : '',
          watched && listsExpiring
            ? html`<div data-expiring-passwords></div>`
            : '',
          this.manageMarkup(),
          this.referenceMarkup(),
        ];
    render(
      main,
      html`
      <section class="dc-dashboard">
        <h1>${t('app.title')}</h1>
        ${this.welcomeMarkup()}
        ${sections}
      </section>`
    );

    for (const button of Array.from(
      main.querySelectorAll<HTMLElement>('[data-open]')
    ))
      button.addEventListener('click', () =>
        ctx.go(button.dataset.open as string)
      );
    for (const button of Array.from(
      main.querySelectorAll<HTMLElement>('[data-new]')
    ))
      button.addEventListener('click', () => {
        const entity = ctx
          .entities()
          .find(candidate => candidate.key === button.dataset.new);
        if (entity)
          background(() => ctx.openForm(entity), 'openForm', ctx.report);
      });
    background(
      () => this.showTransitWaiting(main, generation),
      'showTransitWaiting',
      ctx.report
    );
    if (main.querySelector('[data-upcoming]'))
      background(
        () => this.showUpcoming(main, generation),
        'showUpcoming',
        ctx.report
      );
    if (main.querySelector('[data-locked-accounts]'))
      background(
        () => this.showLocked(main, generation),
        'showLocked',
        ctx.report
      );
    if (main.querySelector('[data-expiring-passwords]'))
      background(
        () => this.showExpiring(main, generation),
        'showExpiring',
        ctx.report
      );
  }

  /**
   * _Locked accounts (N)_ (#426): the accounts of the caller's branches the
   * directory locked after failed sign-ins, read once with the Overview, no
   * account read apart; a failure is said in the section alone.
   *
   * @param main the Overview
   * @param generation the view it was drawn for
   */
  async showLocked(main: HTMLElement, generation: number): Promise<void> {
    const { ctx } = this;
    const listing = await ctx.api.passwordPolicy
      .lockedAccounts(LISTED_ROWS)
      .catch(() => undefined);
    const holder = main.querySelector<HTMLElement>('[data-locked-accounts]');
    if (!ctx.current(generation) || !holder) return;
    const list = listing && this.watchList(listing, 'unlock');
    render(holder, lockedSection(ctx.translator(), list, this.cardHref));
    this.bindRows(main, generation, 'locked', list);
  }

  /**
   * _Passwords expiring soon (N)_ (#426): the accounts of the caller's
   * branches whose password expires within the server's warning period.
   *
   * @param main the Overview
   * @param generation the view it was drawn for
   */
  async showExpiring(main: HTMLElement, generation: number): Promise<void> {
    const { ctx } = this;
    const listing = await ctx.api.passwordPolicy
      .expiringSoon(LISTED_ROWS)
      .catch(() => undefined);
    const holder = main.querySelector<HTMLElement>('[data-expiring-passwords]');
    if (!ctx.current(generation) || !holder) return;
    const list = listing && {
      ...this.watchList(listing, 'reset'),
      days: listing.days,
    };
    render(holder, expiringSection(ctx.translator(), list, this.cardHref));
    this.bindRows(main, generation, 'expiring', list);
  }

  /**
   * A list's rows, judged one by one by the organization the server names
   * for each account (linagora/ldap-rest#911), which an account without one
   * is in none of. The accounts the caller neither administers nor helps
   * are left out, as they could do nothing with them; the others offer
   * Unlock, or Reset password, as their card would, to whoever may use it:
   * Unlock only on a lock the directory set after failed sign-ins (see
   * `lockedByFailures`). An account of no entity the console knows is listed
   * as it comes, with no action.
   *
   * @param listing what the server answered
   * @param offer the action the list's rows offer
   */
  private watchList<T extends ListedAccount>(
    listing: Listing<T>,
    offer: 'unlock' | 'reset'
  ): WatchList<T> & { rows: Watched<T>[] } {
    const { ctx } = this;
    const rights = ctx.rights();
    const unlocks = !!ctx.api.passwordPolicy.locks?.unlocks;
    const rows = listing.accounts.flatMap((account): Watched<T>[] => {
      const dn = comparableDn(account.dn);
      const entity = ctx
        .entities()
        .find(
          candidate =>
            !!candidate.password &&
            !!candidate.base &&
            dn.endsWith(`,${comparableDn(candidate.base)}`)
        );
      if (!entity) return [{ account }];
      const name = entity.organizationLink;
      const link = name ? account[name] : undefined;
      const entry: Entry = {
        dn: account.dn,
        ...(name && link !== undefined ? { [name]: link } : {}),
      };
      if (!rights.writes(entity, entry) && !rights.helps(entity, entry))
        return [];
      return [
        {
          account,
          entity,
          entry,
          organization:
            typeof link === 'string' && link
              ? dnPath(
                  link,
                  ctx.api.organizationRoot,
                  ctx.api.organizationPathSeparator
                )
              : undefined,
          unlock:
            offer === 'unlock' &&
            unlocks &&
            lockedByFailures({
              locked: true,
              lockedAt:
                typeof account.lockedAt === 'string' ? account.lockedAt : null,
              failures: Number(account.failureCount ?? 0),
            }),
          reset: offer === 'reset' && rights.setsPassword(entity, entry),
        },
      ];
    });
    return { rows, truncated: listing.truncated };
  }

  /**
   * Unlock and Reset password on the rows of a list: the card's own
   * actions, given the account as the list names it. Once done, refused or
   * not, the list is read and drawn again, the focus on the button now in
   * the place of the one pressed — the next row's when the account left the
   * list — else on the list's heading. One Unlock at a time; Reset password
   * waits for its panel to close.
   *
   * @param main the Overview
   * @param generation the view it was drawn for
   * @param kind the list
   * @param list its rows, which the buttons name by place
   */
  private bindRows<T extends ListedAccount>(
    main: HTMLElement,
    generation: number,
    kind: 'locked' | 'expiring',
    list: { rows: Watched<T>[] } | undefined
  ): void {
    const { ctx } = this;
    const action = kind === 'locked' ? 'data-row-unlock' : 'data-row-reset';
    const buttons = (): HTMLElement[] =>
      Array.from(
        main.querySelectorAll<HTMLElement>(`[data-${kind}-section] [${action}]`)
      );
    const again = async (place: number): Promise<void> => {
      await (kind === 'locked'
        ? this.showLocked(main, generation)
        : this.showExpiring(main, generation));
      if (!ctx.current(generation)) return;
      const left = buttons();
      const target =
        left[Math.min(place, left.length - 1)] ??
        main.querySelector<HTMLElement>(`[data-${kind}-section] h2`);
      if (ctx.panel.isOpen()) ctx.panel.returnFocusTo(target);
      else target?.focus();
    };
    for (const button of buttons())
      button.addEventListener('click', () => {
        const { account, entity, entry } =
          list?.rows[Number(button.getAttribute(action))] ?? {};
        if (!account || !entity) return;
        const place = buttons().indexOf(button);
        if (kind === 'locked') {
          const name =
            account.displayName || account.uid || rdnValue(account.dn);
          background(
            () =>
              this.alone(() =>
                ctx.unlockAccount(entity, account.dn, name, entry, () =>
                  again(place)
                )
              ),
            'unlock',
            ctx.report
          );
          return;
        }
        if (ctx.panel.isOpen()) return;
        ctx.resetPassword(entity, rdnValue(account.dn), entry, () =>
          background(() => again(place), 'showExpiring', ctx.report)
        );
      });
  }

  /** The address of an account's card, from the DN a list names it by. */
  private readonly cardHref = (dn: string): string | undefined =>
    this.ctx.relationHref(dn, true);

  /**
   * _Upcoming_ (#427): the accounts of the caller's branches the server will
   * disable or delete within a month, in two lists, each date with
   * Postpone… and Cancel for whoever may change the account. Asked of the
   * server's lifecycle task, which narrows it to what the caller reads; a
   * failure is said in the section alone.
   *
   * @param main the Overview
   * @param generation the view it was drawn for
   */
  async showUpcoming(main: HTMLElement, generation: number): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const holder = main.querySelector<HTMLElement>('[data-upcoming]');
    if (!holder) return;
    let answer: { entries: UpcomingEntry[]; truncated: boolean };
    try {
      answer = await ctx.api.lifecycle.upcoming(UPCOMING_DAYS);
    } catch {
      if (!ctx.current(generation)) return;
      render(
        holder,
        this.upcomingMarkup(
          html`<p class="dc-muted" data-upcoming-failed>${t('upcoming.failed')}</p>`
        )
      );
      return;
    }
    if (!ctx.current(generation)) return;
    const scheduled = this.scheduled(answer.entries);
    const lists = (['disable', 'deletion'] as const)
      .map(kind => ({
        kind,
        items: scheduled
          .filter(entry => entry.kind === kind)
          .sort((a, b) => parseDay(a.date) - parseDay(b.date)),
      }))
      .filter(list => list.items.length > 0);
    const count = (n: number): string => `${n}${answer.truncated ? '+' : ''}`;
    // The buttons name a date by its place in both lists, read in order.
    const all = lists.flatMap(list => list.items);
    render(
      holder,
      this.upcomingMarkup(
        lists.length === 0
          ? html`<p class="dc-muted" data-upcoming-empty>${t('upcoming.empty')}</p>`
          : html`${lists.map(
              ({ kind, items }) => html`
              <h3 id="dc-upcoming-${kind}">${t(`upcoming.${kind}`, {
                count: count(items.length),
              })}</h3>
              ${this.upcomingTable(kind, items, all.indexOf(items[0]))}`
            )}${
              answer.truncated
                ? html`<p class="dc-muted">${t('upcoming.truncated', {
                    count: answer.entries.length,
                  })}</p>`
                : ''
            }`
      )
    );
    for (const button of Array.from(
      holder.querySelectorAll<HTMLElement>('[data-postpone]')
    ))
      button.addEventListener('click', () =>
        this.postpone(all[Number(button.dataset.postpone)])
      );
    for (const button of Array.from(
      holder.querySelectorAll<HTMLElement>('[data-unschedule]')
    )) {
      const entry = all[Number(button.dataset.unschedule)];
      button.addEventListener('click', () =>
        background(
          () => this.alone(() => this.write(entry)),
          'cancelSchedule',
          ctx.report
        )
      );
    }
  }

  /** The section around what _Upcoming_ says. */
  private upcomingMarkup(content: SafeHtml): SafeHtml {
    const t = this.ctx.t;
    return html`
      <section class="dc-upcoming" data-upcoming-section>
        <h2>${t('upcoming.title')}</h2>
        <p class="dc-muted">${t('upcoming.window', { count: UPCOMING_DAYS })}</p>
        ${content}
      </section>`;
  }

  /**
   * The dates of the accounts listed, one per kind, each with whether the
   * caller may change the account, judged by the organization link the
   * listing carries (linagora/ldap-rest#909). An item without one, an
   * account attached to no organization, is offered nothing here: its name
   * leads to the card, where the date is edited.
   */
  private scheduled(entries: UpcomingEntry[]): Scheduled[] {
    const { ctx } = this;
    const rights = ctx.rights();
    return entries.flatMap(item => {
      const entity = ctx
        .entities()
        .find(candidate => candidate.singularName === item.entity);
      if (!entity) return [];
      const link = entity.organizationLink;
      const writes =
        !!link &&
        item[link] !== undefined &&
        rights.writes(entity, { dn: item.dn, [link]: item[link] });
      const { disable, deletion } = ctx.api.lifecycle.dates(entity);
      const dated: [Scheduled['kind'], string?, string?][] = [
        ['disable', item.disableOn, disable],
        ['deletion', item.deletionDate, deletion],
      ];
      return dated.flatMap(([kind, date, attribute]) =>
        date && attribute
          ? [{ item, entity, kind, date, attribute, writes }]
          : []
      );
    });
  }

  /**
   * One list of _Upcoming_: the accounts, their dates and what may be done.
   *
   * @param kind what the server will do
   * @param items the dates, in order
   * @param start the place of the first among both lists
   */
  private upcomingTable(
    kind: Scheduled['kind'],
    items: Scheduled[],
    start: number
  ): SafeHtml {
    const { ctx } = this;
    const t = ctx.t;
    const language = ctx.translator().language;
    const acts = items.some(entry => entry.writes);
    return dataTable({
      className: 'dc-upcoming-table',
      name: { labelledBy: `dc-upcoming-${kind}` },
      columns: [
        { heading: t('upcoming.column.name') },
        { heading: t('upcoming.column.date') },
        ...(acts
          ? [{ heading: t('upcoming.column.actions'), hidden: true }]
          : []),
      ],
      rows: items.map((entry, i) => {
        const name = nameOf(entry.item);
        const index = start + i;
        const label = kind === 'disable' ? 'Disable' : 'Deletion';
        return html`<tr data-upcoming-row="${entry.item.id}">
          <td><a href="${EntityList.entryHref(entry.entity, entry.item.id)}">${name}</a></td>
          <td>${formatDate(entry.date, language)}</td>
          ${
            acts
              ? html`<td class="dc-upcoming-actions">${
                  entry.writes
                    ? html`<button type="button" class="dc-button" data-postpone="${index}"
                        aria-label="${t(`upcoming.postpone${label}`, { name })}">${t(
                          'upcoming.postpone'
                        )}</button>
                      <button type="button" class="dc-button" data-unschedule="${index}"
                        aria-label="${t(`upcoming.cancel${label}`, { name })}">${t(
                          'upcoming.cancel'
                        )}</button>`
                    : ''
                }</td>`
              : ''
          }
        </tr>`;
      }),
    });
  }

  /**
   * _Waiting in transit (N)_, on the Overview: what other administrators
   * handed over, each with Claim…. Nothing told the receiving side of a
   * hand-over, and an entry nobody noticed stayed in transit, managed by no
   * one. Absent when nothing waits.
   *
   * @param main the Overview
   * @param generation the view it was drawn for
   */
  async showTransitWaiting(
    main: HTMLElement,
    generation: number
  ): Promise<void> {
    const { ctx } = this;
    const waiting = await ctx.readTransit();
    if (!ctx.current(generation) || !waiting?.entries.length) return;
    const names = await ctx.attachedNames();
    const holder = main.querySelector<HTMLElement>('[data-transit-waiting]');
    if (!ctx.current(generation) || !holder) return;
    const t = ctx.t;
    const entities = ctx.entities();
    const rights = ctx.rights();
    // Only invite a caller who can claim at least one of the entries: a
    // read-only administrator sees the list but no Claim… button, and the
    // help text must not ask for an action the page does not offer.
    const claimable = waiting.entries.some(entry => {
      const entity = entities.find(item => item.key === entry.entity);
      return !!entity && rights.claimable(entry, entity);
    });
    // What is handed over to the caller's organizations first, and whom
    // each entry is for, when the server keeps it (#421).
    const tables = new AttachedTables({
      entities,
      members: ctx.transitMineFirst(waiting),
      translator: ctx.translator(),
      name: rdnValue(rights.transit || ''),
      pointerLabel: names,
      hideEmpty: true,
      rowAction: ctx.claimAction(),
      address: ctx.transitAddressColumn(),
      onOpen: (href: string): void => {
        window.location.hash = href;
      },
    });
    render(
      holder,
      html`
      <section class="dc-transit-waiting" data-transit-section>
        <h2>${t('transit.waiting', {
          count: `${waiting.entries.length}${waiting.truncated ? '+' : ''}`,
        })}</h2>
        <p class="dc-muted">${t(
          claimable ? 'transit.waitingHelp' : 'transit.waitingHelpReadOnly'
        )}</p>
        ${tables.markup()}
      </section>`
    );
    tables.bind(holder);
  }

  /**
   * Postpone…: another day for the disable or the deletion, from today on,
   * asked in a small panel; the date stays a UTC day, as the form writes it.
   *
   * @param entry the date to move
   */
  private postpone(entry: Scheduled): void {
    const { ctx } = this;
    const t = ctx.t;
    const name = nameOf(entry.item);
    const label = entry.kind === 'disable' ? 'Disable' : 'Deletion';
    const today = new Date().toISOString().slice(0, 10);
    ctx.panel.open(
      t(`upcoming.postpone${label}`, { name }),
      body => {
        render(
          body,
          html`
          <form class="dc-form" novalidate>
            <div class="dc-field">
              <label for="dc-upcoming-date">${t('upcoming.newDate')}</label>
              <input id="dc-upcoming-date" type="date" class="dc-input" required
                min="${today}" value="${EntityForm.toDateInput(entry.date)}"
                aria-describedby="dc-upcoming-date-hint" />
              <p class="dc-hint" id="dc-upcoming-date-hint">${t(
                'upcoming.newDateHint'
              )}</p>
              <p class="dc-error" id="dc-upcoming-date-error" data-error hidden></p>
            </div>
            <div class="dc-form-actions">
              <button type="button" class="dc-button" data-cancel>${t('app.cancel')}</button>
              <button type="submit" class="dc-button dc-button-primary">${t(
                'upcoming.postponeButton'
              )}</button>
            </div>
          </form>`
        );
        const input = body.querySelector<HTMLInputElement>('#dc-upcoming-date');
        const error = body.querySelector<HTMLElement>('[data-error]');
        body
          .querySelector('[data-cancel]')
          ?.addEventListener('click', () => ctx.panel.close());
        body.querySelector('form')?.addEventListener('submit', event => {
          event.preventDefault();
          const value = input?.value ?? '';
          if (!input || !error) return;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || beforeToday(value)) {
            error.textContent = t('form.pastDate');
            error.hidden = false;
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute(
              'aria-describedby',
              'dc-upcoming-date-hint dc-upcoming-date-error'
            );
            input.focus();
            return;
          }
          ctx.panel.close(true);
          background(
            () =>
              this.alone(() =>
                this.write(entry, EntityForm.toDirectoryDate(value))
              ),
            'postponeSchedule',
            ctx.report
          );
        });
      },
      true
    );
  }

  /**
   * Move a date, or take it off the account (Cancel): the server then has
   * nothing to do on it. Cancel asks nothing, like Unlock: it is undone by
   * setting the date again, and it only keeps an account as it is.
   *
   * @param entry the date
   * @param date the new one, as stored; none to cancel
   */
  private async write(entry: Scheduled, date?: string): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const name = nameOf(entry.item);
    const label = entry.kind === 'disable' ? 'disable' : 'deletion';
    try {
      if (date)
        await ctx.api.update(entry.entity, entry.item.id, {
          [entry.attribute]: date,
        });
      else
        await ctx.api.update(entry.entity, entry.item.id, {}, [
          entry.attribute,
        ]);
    } catch (err) {
      ctx.toast(readFailure(err, ctx.translator()).message, true);
      return;
    }
    ctx.toast(
      date
        ? t(`upcoming.${label}Moved`, {
            name,
            date: formatDate(date, ctx.translator().language),
          })
        : t(`upcoming.${label}Cancelled`, { name })
    );
    await ctx.refresh();
  }

  /** Run a write unless one is under way. */
  private async alone(work: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await work();
    } finally {
      this.busy = false;
    }
  }

  /** Who is signed in: by name and address, else as the scope gives it. */
  private welcomeMarkup(): SafeHtml {
    const { ctx } = this;
    const user = ctx.rights().user;
    if (!user) return html``;
    const account = ctx.account();
    const text = account?.email
      ? ctx.t('dashboard.welcomeNamed', {
          name: account.name,
          email: account.email,
        })
      : ctx.t('dashboard.welcome', {
          user: account?.name || user,
        });
    return html`<p class="dc-muted">${text}</p>`;
  }

  /** The cards of the entities, with what can be done to them. */
  private manageMarkup(): SafeHtml {
    const { ctx } = this;
    const t = ctx.t;
    const { primary } = splitEntities(ctx.entities());
    return html`
      <h2>${t('dashboard.entities')}</h2>
      <ul class="dc-cards">
        ${primary.map(entity => {
          const allowed = ctx.rights().canCreate(entity);
          return html`<li class="dc-card">
              <header class="dc-card-title">
                <span class="dc-entity-icon" aria-hidden="true">${initial(
                  ctx.plural(entity)
                )}</span>
                <h3>${ctx.plural(entity)}</h3>
              </header>
              <div class="dc-card-actions">
                <button type="button" class="dc-button" data-open="${
                  entity.key
                }">${t('list.open')}</button>
                ${
                  allowed
                    ? html`<button type="button" class="dc-button dc-button-primary" data-new="${
                        entity.key
                      }">${ctx.createLabel(entity)}</button>`
                    : html`<span class="dc-muted">${t('dashboard.noCreate')}</span>`
                }
              </div>
            </li>`;
        })}
      </ul>`;
  }

  /** The links to the reference data and the password policies. */
  private referenceMarkup(): SafeHtml {
    const { ctx } = this;
    const settings = [
      ...splitEntities(ctx.entities()).reference.map(entity => ({
        key: entity.key,
        label: ctx.plural(entity),
      })),
      ...(ctx.rights().managesPolicies()
        ? [{ key: POLICIES_KEY, label: ctx.t('nav.policies') }]
        : []),
    ];
    if (!settings.length) return html``;
    return html`
      <h2>${ctx.t('nav.reference')}</h2>
      <ul class="dc-reference">
        ${settings.map(
          ({ key, label }) =>
            html`<li><button type="button" class="dc-reference-link" data-open="${
              key
            }">${label}</button></li>`
        )}
      </ul>`;
  }

  /**
   * The overview of an account administering nothing. Three cards, each
   * opening on "nothing to manage", were three dead ends: this says it
   * once, and where to turn.
   */
  private noRightsMarkup(): SafeHtml {
    const { ctx } = this;
    const t = ctx.t;
    const name = ctx.account()?.name || ctx.rights().user;
    const logout = ctx.api.logoutUrl;
    return html`
      <div class="dc-no-rights" data-no-rights>
        <h2>${t('dashboard.noRightsTitle')}</h2>
        <p>${
          name
            ? t('dashboard.noRightsBody', { name })
            : t('dashboard.noRightsBodyUnknown')
        }</p>
        ${
          logout
            ? html`<a class="dc-button dc-button-primary" href="${
                logout
              }">${t('app.logout')}</a>`
            : ''
        }
      </div>`;
  }
}

/** What an account is called in _Upcoming_: its name, else its identifier. */
function nameOf(item: UpcomingEntry): string {
  return item.displayName || item.id;
}
