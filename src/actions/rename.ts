/**
 * Rename… on the card of an account or a group, and Move… on the card of an
 * organization (#410): the entry keeps what it holds and what names it,
 * under a new identifier or another parent.
 *
 * @module twake-directory-manager/actions/rename
 */

import type { RenameOutcome } from '../api/renames';
import { SEARCH_MINIMUM } from '../components/EntityList';
import {
  GroupPicker,
  type GroupAnswer,
  type GroupChoice,
} from '../components/GroupPicker';
import type { ConsoleContext } from '../console/context';
import { routeOf, type Route } from '../console/route';
import { moveTargets, type MoveTargets } from '../console/targets';
import {
  attributeHint,
  comparableDn,
  dnPath,
  entryValue,
  explainRefusal,
  parentDn,
  patternRefusal,
  withinDn,
} from '../format';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';

/** An organization offered as the new parent. */
interface Target {
  dn: string;
  label: string;
}

/**
 * Hold the panel open while a request runs: Escape, Cancel and the close
 * button wait for its answer, which would otherwise come to a panel gone,
 * and a reload asks first. The panel's own Cancel is disabled meanwhile.
 *
 * @param ctx the console
 * @param body the panel's body
 * @param running whether the request is under way
 */
function holdWhile(
  ctx: ConsoleContext,
  body: HTMLElement,
  running: boolean
): void {
  ctx.panel.setGuard(running ? (): boolean => false : null);
  ctx.panel.setDirty(running ? (): boolean => true : null);
  const cancel = body.querySelector<HTMLButtonElement>('[data-cancel]');
  if (cancel) cancel.disabled = running;
}

/**
 * Whether the server refused a rename because the identifier is taken: a
 * `409` saying so, or describing the value as one already used. Another
 * `409` (the placeholder member of the groups, say) is said as the server
 * words it.
 *
 * @param err what the request threw
 */
function taken(err: unknown): boolean {
  const { status, message, refusal } = (err ?? {}) as {
    status?: number;
    message?: string;
    refusal?: { code?: string };
  };
  return (
    status === 409 &&
    (refusal?.code === 'unique' || /already exists/i.test(message ?? ''))
  );
}

/**
 * Whether the server refused a move because it does not load the plugin
 * that updates what lies under the organization: ldap-rest answers `503`
 * naming it (`Organizations cannot be moved: core/ldap/departmentSync is not
 * loaded`). Another `503`, a directory down, is said as any failure.
 *
 * @param err what the request threw
 */
function withoutDepartmentSync(err: unknown): boolean {
  const { status, message } = (err ?? {}) as {
    status?: number;
    message?: string;
  };
  return status === 503 && /departmentSync/.test(message ?? '');
}

/**
 * Whether a move went unanswered: a `504`, or a `502`. A large move outlasts
 * a proxy's default wait (ingress-nginx gives up after 60 s,
 * linagora/ldap-rest#953), and the server goes on moving; but who gave up is
 * not known, and a `502` is as often a server never reached. The move may be
 * running, done, or never started: only a reload tells.
 *
 * @param err what the request threw
 */
function unanswered(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 502 || status === 504;
}

/**
 * Say a refusal under the field of the panel, the field marked invalid and
 * described by it, the focus on it; or take it away.
 *
 * @param body the panel's body
 * @param message what to say; none clears it
 */
function sayError(body: HTMLElement, message?: string): void {
  const error = body.querySelector<HTMLElement>('[data-error]');
  const input = body.querySelector<HTMLElement>('[data-renamed-field]');
  if (!error) return;
  error.textContent = message ?? '';
  error.hidden = !message;
  if (!input) return;
  const described = (input.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(id => id && id !== error.id);
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', [...described, error.id].join(' '));
    input.focus();
  } else {
    input.removeAttribute('aria-invalid');
    input.setAttribute('aria-describedby', described.join(' '));
  }
}

/**
 * Rename… and Move…. A class given the context, as the other actions are:
 * the console makes one, which holds only whether a Move… is still reading
 * where it may go.
 */
export class RenameActions {
  /**
   * A Move… reading its organizations: a second press waits for nothing,
   * rather than open a second panel once the first is closed.
   */
  private reading = false;

  /** @param ctx the console, as an action sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Open _Rename <name>_: the new identifier, held to the rule a creation
   * applies, then the server's rename. A refusal, a taken identifier
   * included, is said under the field and the panel stays; while the
   * request runs, the panel waits for it. Once renamed, the card opens at
   * its new address when the panel closes.
   *
   * @param entity the entry's entity, an account's or a group's
   * @param id the entry's identifier
   * @param entry the entry, as its card read it
   */
  rename(entity: EntityDescriptor, id: string, entry: Entry): void {
    const { ctx } = this;
    const t = ctx.t;
    const translator = ctx.translator();
    const group = entity.kind === 'group';
    const name = ctx.personName(entity, entry, id);
    const attr = entity.schema.attributes[entity.mainAttribute];
    // A group's name follows a rule the creation form says under its field;
    // an account's identifier is mostly derived from its address, and its
    // rule is said only when a value breaks it.
    const rule = group ? attributeHint(attr, translator.language) : undefined;
    // The identifier the entry carries once the server renamed it.
    let renamed: string | undefined;
    ctx.panel.open(
      t('rename.title', { name }),
      body => {
        render(
          body,
          html`
          <form class="dc-form" novalidate>
            <div class="dc-field">
              <label for="dc-rename-id">${t(
                group ? 'rename.newName' : 'rename.newIdentifier'
              )}</label>
              <input id="dc-rename-id" class="dc-input" type="text" required
                autocomplete="off" spellcheck="false" value="${id}" data-renamed-field
                aria-describedby="dc-rename-today${rule ? ' dc-rename-rule' : ''}" />
              <p class="dc-hint" id="dc-rename-today">${t('rename.today', {
                id,
              })}</p>
              ${rule ? html`<p class="dc-hint" id="dc-rename-rule">${rule}</p>` : ''}
              <p class="dc-error" id="dc-rename-error" role="alert" data-error hidden></p>
            </div>
            <p>${this.keeps(entity, name)}</p>
            <div class="dc-form-actions">
              <button type="button" class="dc-button" data-cancel>${t(
                'app.cancel'
              )}</button>
              <button type="submit" class="dc-button dc-button-primary">${t(
                'rename.button'
              )}</button>
            </div>
          </form>`
        );
        const form = body.querySelector('form');
        const input = body.querySelector<HTMLInputElement>('#dc-rename-id');
        const submit = body.querySelector<HTMLButtonElement>(
          'button[type="submit"]'
        );
        // Whether the panel still shows this form: one opened over it
        // meanwhile is not this rename's to write into.
        const own = (): boolean => !!form?.isConnected;
        body
          .querySelector('[data-cancel]')
          ?.addEventListener('click', () => ctx.panel.close());
        form?.addEventListener('submit', event => {
          event.preventDefault();
          if (!input || !submit || submit.disabled) return;
          const newId = input.value.trim();
          // The directory compares identifiers regardless of case, as the
          // server's own check of the current one does.
          const problem = !newId
            ? t('form.fieldRequired')
            : newId.toLowerCase() === id.toLowerCase()
              ? t('rename.unchanged')
              : this.ruleProblem(entity, newId);
          if (problem) {
            sayError(body, problem);
            return;
          }
          sayError(body);
          submit.disabled = true;
          holdWhile(ctx, body, true);
          const send = (): Promise<RenameOutcome> =>
            ctx.api.renames.rename(entity, id, newId);
          background(
            async () => {
              try {
                const result = await send();
                renamed = newId;
                const done = t('rename.done', { old: id, new: newId });
                const left = t('rename.unfinished', { old: id, new: newId });
                // Checked once the answer is in, before either way below:
                // nothing is awaited between here and `unfinished()`.
                if (!own()) {
                  // Replaced by another panel meanwhile, whose close told
                  // nothing yet: `whenClosed` is set once the panel is
                  // filled (`PanelService.open()` clears it first), and
                  // fired at the replacement, before `renamed` was set. The
                  // card follows now.
                  ctx.toast(result.complete ? done : left, !result.complete);
                  this.reopen(entity, id, newId);
                  return;
                }
                holdWhile(ctx, body, false);
                if (result.complete) {
                  ctx.toast(done);
                  ctx.panel.close();
                } else this.unfinished(body, left, send, done, entity);
              } catch (err) {
                const message = taken(err)
                  ? t('rename.taken', { value: newId })
                  : explainRefusal(err, entity.schema, translator, name)
                      .message;
                if (!own()) {
                  ctx.toast(message, true);
                  return;
                }
                holdWhile(ctx, body, false);
                submit.disabled = false;
                sayError(body, message);
              }
            },
            'rename',
            ctx.report
          );
        });
      },
      true
    );
    if (!ctx.panel.isOpen()) return;
    ctx.panel.whenClosed(() => {
      if (renamed) this.reopen(entity, id, renamed);
    });
  }

  /**
   * What a rename leaves as it was, said before it is made: an account
   * keeps its groups, delegations and department, and signs in with the new
   * identifier; a group keeps its members and owners, and what names it
   * follows.
   */
  private keeps(entity: EntityDescriptor, name: string): string {
    const t = this.ctx.t;
    if (entity.kind === 'group') return t('rename.groupKeeps');
    return entity.password
      ? `${t('rename.signIn', { name })} ${t('rename.keeps')}`
      : t('rename.keeps');
  }

  /**
   * The rule of the creation form a new identifier breaks, said as the form
   * says it, if any. A rule the browser cannot read is the server's to
   * apply.
   */
  private ruleProblem(
    entity: EntityDescriptor,
    value: string
  ): string | undefined {
    const attr = entity.schema.attributes[entity.mainAttribute];
    if (!attr?.test) return undefined;
    try {
      if (new RegExp(attr.test).test(value)) return undefined;
    } catch {
      return undefined;
    }
    return patternRefusal('form', attr, value, this.ctx.translator());
  }

  /**
   * The card of a renamed entry, at its new address, in place of the old
   * one, which leads nowhere now. Only when the card is still the page: a
   * page reached meanwhile stays.
   */
  private reopen(entity: EntityDescriptor, id: string, renamed: string): void {
    const { ctx } = this;
    const route = this.address();
    if (
      route.view !== 'entity' ||
      route.entity !== entity.key ||
      route.id !== id
    )
      return;
    ctx.record(`${entity.key}/${encodeURIComponent(renamed)}`, true);
    background(() => this.refreshCard(), 'renamed', ctx.report);
  }

  /**
   * The page the address names now. Not the console's route: a page left
   * with Back or a link closes the panel before the console follows the new
   * address, and the route still names the card left.
   */
  private address(): Route {
    return typeof window === 'undefined'
      ? this.ctx.route()
      : routeOf(window.location.hash);
  }

  /**
   * Draw the page again, then give the focus to the card's _More actions_:
   * the item the panel gave it back to was drawn anew, and the keyboard
   * would start again from the top of the page.
   *
   * @param card the card holding the menu, on a page drawing more than one
   */
  private async refreshCard(card = '[data-main]'): Promise<void> {
    await this.ctx.refresh();
    // Not behind a panel open meanwhile, which holds the keyboard.
    if (this.ctx.panel.isOpen()) return;
    this.ctx.main()?.querySelector<HTMLElement>(`${card} [data-more]`)?.focus();
  }

  /**
   * The server renamed or moved the entry but left some of what names it
   * behind (`207`): the panel says so, and _Retry_ sends the same request,
   * which finishes it; the sentence describes Retry, which has the focus.
   * A retry that finishes closes the panel; one that does not, or fails,
   * says so under the sentence. While it runs, the panel waits for it.
   *
   * @param body the panel's body
   * @param said what was done, and what was left
   * @param again the same request
   * @param done the toast once it is finished
   * @param entity the entity, to say a refusal in its words
   */
  private unfinished(
    body: HTMLElement,
    said: string,
    again: () => Promise<RenameOutcome>,
    done: string,
    entity: EntityDescriptor
  ): void {
    const { ctx } = this;
    const t = ctx.t;
    render(
      body,
      html`
      <div class="dc-form">
        <p id="dc-unfinished" data-unfinished>${said}</p>
        <p class="dc-error" id="dc-unfinished-error" role="alert" data-error hidden></p>
        <div class="dc-form-actions">
          <button type="button" class="dc-button" data-cancel>${t(
            'app.close'
          )}</button>
          <button type="button" class="dc-button dc-button-primary" data-retry
            aria-describedby="dc-unfinished">${t('app.retry')}</button>
        </div>
      </div>`
    );
    const retry = body.querySelector<HTMLButtonElement>('[data-retry]');
    const own = (): boolean => !!retry?.isConnected;
    body
      .querySelector('[data-cancel]')
      ?.addEventListener('click', () => ctx.panel.close());
    retry?.focus();
    retry?.addEventListener('click', () => {
      if (retry.disabled) return;
      retry.disabled = true;
      sayError(body);
      holdWhile(ctx, body, true);
      background(
        async () => {
          let message: string | undefined;
          try {
            const result = await again();
            if (result.complete) {
              ctx.toast(done);
              if (own()) {
                holdWhile(ctx, body, false);
                ctx.panel.close();
              }
              return;
            }
            message = t('rename.stillUnfinished');
          } catch (err) {
            message = explainRefusal(
              err,
              entity.schema,
              ctx.translator()
            ).message;
          }
          if (!own()) {
            ctx.toast(message, true);
            return;
          }
          holdWhile(ctx, body, false);
          retry.disabled = false;
          sayError(body, message);
        },
        'renameRetry',
        ctx.report
      );
    });
  }

  /**
   * Open _Move <path>_ on an organization's card: _Under the organization_,
   * among those the caller writes (the organizations of Move to…, see
   * {@link moveTargets}), less the organization itself, those under it, the
   * one it hangs from and the transit branch. The server moves what lies
   * under it and updates the Department of every entry attached there
   * before it answers. A refusal is said in the panel, which stays; a move
   * left unanswered (`504`, `502`) is said as perhaps running, Move held
   * back, and the card read again on Close; once moved, the tree is read again where it left and where it went, and the
   * moved organization selected, when the panel closes.
   *
   * @param entity the organizations' entity
   * @param entry the organization, as its card read it
   * @param dn the organization
   */
  async moveOrganization(
    entity: EntityDescriptor,
    entry: Entry,
    dn: string
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const separator = ctx.api.organizationPathSeparator;
    const stored = entity.organizationPath
      ? [entryValue(entry, entity.organizationPath) ?? []].flat()[0]
      : undefined;
    const path =
      String(stored ?? '') || dnPath(dn, ctx.api.organizationRoot, separator);
    if (this.reading || ctx.panel.isOpen()) return;
    const address =
      typeof window === 'undefined' ? undefined : window.location.hash;
    let found: MoveTargets;
    this.reading = true;
    try {
      found = await moveTargets(ctx);
    } catch (err) {
      ctx.toast((err as Error).message, true);
      return;
    } finally {
      this.reading = false;
    }
    // Gone elsewhere, or another panel opened, while the tree was read.
    if (
      (typeof window !== 'undefined' && window.location.hash !== address) ||
      ctx.panel.isOpen()
    )
      return;
    const parent = parentDn(dn);
    const transit = ctx.rights().transit;
    const top = ctx.api.organizationRoot;
    // Not offered: the organization itself and what lies under it, which
    // the server refuses (`Cannot move organization into itself or its
    // descendant`); anything in the transit branch (`An organization cannot
    // be moved into the transit branch`); a branch the caller writes above
    // the tree's top (`An organization cannot be moved out of the
    // organization tree`); and the one it hangs from, a move to where it
    // is, which the server refuses when it is named as it names it (`Cannot
    // move organization to its current location`), and which would change
    // nothing otherwise.
    const keep = (target: string): boolean =>
      !withinDn(target, dn) &&
      !(parent && comparableDn(target) === comparableDn(parent)) &&
      !(transit && withinDn(target, transit)) &&
      !(top && !withinDn(target, top));
    const listed =
      'listed' in found
        ? found.listed.filter(target => keep(target.dn))
        : undefined;
    const search = 'search' in found ? found.search : undefined;
    let target: Target | undefined;
    let running = false;
    let moved: { dn: string; into: string } | undefined;
    // Left unanswered: the card behind may show an organization gone.
    let unsure = false;
    const submitOf = (): HTMLButtonElement | null | undefined =>
      ctx.panel
        .parts()
        .body?.querySelector<HTMLButtonElement>('button[type="submit"]');
    const picker = search
      ? new GroupPicker({
          report: ctx.report,
          announce: ctx.announce,
          translator: ctx.translator(),
          single: true,
          words: {
            field: t('orgMove.target'),
            hint: t('transit.search', { count: SEARCH_MINIMUM }),
          },
          search: async (query: string): Promise<GroupAnswer> => {
            const answer = await search(query);
            return {
              ...answer,
              choices: answer.choices.filter(choice => keep(choice.dn)),
            };
          },
          field: {
            none: t('bulk.moveNone'),
            onChange: (chosen: GroupChoice[]): void => {
              target = chosen[0]
                ? { dn: chosen[0].dn, label: chosen[0].label }
                : undefined;
              const submit = submitOf();
              if (submit) submit.disabled = running || !target;
            },
          },
        })
      : undefined;
    ctx.panel.open(
      t('orgMove.title', { name: path }),
      body => {
        if (listed && listed.length === 0) {
          render(body, html`<p class="dc-empty">${t('orgMove.noTarget')}</p>`);
          return;
        }
        render(
          body,
          html`
          <form class="dc-form" novalidate>
            ${
              listed
                ? html`
                <div class="dc-field">
                  <label for="dc-org-move-target">${t('orgMove.target')}</label>
                  <select id="dc-org-move-target" class="dc-input" data-renamed-field>
                    <option value="">${t('orgMove.choose')}</option>
                    ${listed.map(
                      organization =>
                        html`<option value="${organization.dn}">${organization.label}</option>`
                    )}
                  </select>
                </div>`
                : html`<div data-org-move-picker></div>`
            }
            <p>${t('orgMove.follows')}</p>
            <p class="dc-error" id="dc-org-move-error" role="alert" data-error hidden></p>
            <div class="dc-form-actions">
              <button type="button" class="dc-button" data-cancel>${t(
                'app.cancel'
              )}</button>
              <button type="submit" class="dc-button dc-button-primary" disabled>${t(
                'orgMove.button'
              )}</button>
            </div>
          </form>`
        );
        const holder = body.querySelector<HTMLElement>(
          '[data-org-move-picker]'
        );
        if (holder && picker) picker.render(holder);
        // Enter in the search picks a suggestion. With none to pick and no
        // organization chosen, the browser would send a form that cannot
        // move anything: held back. Once one is chosen, the form is
        // complete and Enter sends it, as from any field. Enter on the × of
        // the one chosen, or on Move, is the button's.
        holder?.addEventListener('keydown', event => {
          if (
            event.key === 'Enter' &&
            !event.defaultPrevented &&
            !target &&
            (event.target as HTMLElement).matches('input')
          )
            event.preventDefault();
        });
        const select = body.querySelector<HTMLSelectElement>(
          '#dc-org-move-target'
        );
        select?.addEventListener('change', () => {
          target = listed?.find(
            organization => organization.dn === select.value
          );
          const submit = submitOf();
          if (submit) submit.disabled = running || !target;
        });
        body
          .querySelector('[data-cancel]')
          ?.addEventListener('click', () => ctx.panel.close());
        const form = body.querySelector('form');
        // Whether the panel still shows this form (see rename).
        const own = (): boolean => !!form?.isConnected;
        form?.addEventListener('submit', event => {
          event.preventDefault();
          const into = target;
          const submit = submitOf();
          if (!into || running) return;
          running = true;
          if (submit) submit.disabled = true;
          sayError(body);
          holdWhile(ctx, body, true);
          const send = (): Promise<RenameOutcome> =>
            ctx.api.renames.moveOrganization(dn, into.dn);
          background(
            async () => {
              try {
                const result = await send();
                // A server that does not say where it went leaves the card
                // where it was: the tree, read again, shows it.
                moved = { dn: result.dn ?? dn, into: into.dn };
                const done = t('orgMove.done', {
                  name: path,
                  organization: into.label,
                });
                const left = t('orgMove.unfinished', {
                  name: path,
                  organization: into.label,
                });
                if (!own()) {
                  // Replaced by another panel meanwhile (see rename).
                  ctx.toast(result.complete ? done : left, !result.complete);
                  const at = moved;
                  background(
                    () => this.showMoved(dn, parent, at),
                    'organizationMoved',
                    ctx.report
                  );
                  return;
                }
                holdWhile(ctx, body, false);
                if (result.complete) {
                  ctx.toast(done);
                  ctx.panel.close();
                } else this.unfinished(body, left, send, done, entity);
              } catch (err) {
                if (unanswered(err)) {
                  // Move stays held: the server may still be at it.
                  const said = t('orgMove.noAnswer', { name: path });
                  background(
                    () => this.reread(parent, into.dn),
                    'organizationMoved',
                    ctx.report
                  );
                  if (!own()) {
                    ctx.toast(said, true);
                    return;
                  }
                  unsure = true;
                  holdWhile(ctx, body, false);
                  this.noAnswer(body, said);
                  return;
                }
                running = false;
                const message = withoutDepartmentSync(err)
                  ? t('orgMove.unavailable')
                  : explainRefusal(err, entity.schema, ctx.translator(), path)
                      .message;
                if (!own()) {
                  ctx.toast(message, true);
                  return;
                }
                holdWhile(ctx, body, false);
                if (submit) submit.disabled = false;
                sayError(body, message);
              }
            },
            'moveOrganization',
            ctx.report
          );
        });
      },
      true
    );
    if (!ctx.panel.isOpen()) return;
    ctx.panel.whenClosed(() => {
      const done = moved;
      if (done)
        background(
          () => this.showMoved(dn, parent, done),
          'organizationMoved',
          ctx.report
        );
      // Read again, the card no longer offers Move… on an organization
      // gone: a second move would run the first one's again.
      else if (unsure && this.onCard(dn))
        background(
          () => this.refreshCard('[data-org-detail]'),
          'organizationMoved',
          ctx.report
        );
    });
  }

  /**
   * A move left unanswered, which may still be running: the panel says so,
   * with Close alone, which the sentence describes and which has the focus;
   * no Move, which would send it again.
   *
   * @param body the panel's body
   * @param said what happened, and what to do
   */
  private noAnswer(body: HTMLElement, said: string): void {
    const { ctx } = this;
    render(
      body,
      html`
      <div class="dc-form">
        <p id="dc-no-answer" data-no-answer>${said}</p>
        <div class="dc-form-actions">
          <button type="button" class="dc-button" data-cancel
            aria-describedby="dc-no-answer">${ctx.t('app.close')}</button>
        </div>
      </div>`
    );
    const close = body.querySelector<HTMLButtonElement>('[data-cancel]');
    close?.addEventListener('click', () => ctx.panel.close());
    close?.focus();
  }

  /**
   * Read the tree again where an organization left and where it went.
   *
   * @param parent the organization it left
   * @param into the one it went under
   */
  private async reread(
    parent: string | undefined,
    into: string
  ): Promise<void> {
    const tree = this.ctx.tree();
    if (!tree) return;
    if (parent) await tree.refresh(parent).catch(() => []);
    await tree.refresh(into).catch(() => []);
  }

  /**
   * The tree once an organization moved: the branch it left and the one it
   * went to read again, and its card opened where it now stands, in place of
   * the old address, which leads nowhere. Only when the organizations page
   * is still the one on screen.
   *
   * @param dn where it stood
   * @param parent the organization it left
   * @param moved where it stands now, and under which organization
   */
  private async showMoved(
    dn: string,
    parent: string | undefined,
    moved: { dn: string; into: string }
  ): Promise<void> {
    if (!this.onCard(dn)) return;
    await this.reread(parent, moved.into);
    this.ctx.record(`organizations/${encodeURIComponent(moved.dn)}`, true);
    await this.refreshCard('[data-org-detail]');
  }

  /**
   * Whether the organizations page is still the one on screen, on this
   * organization's card.
   *
   * @param dn the organization
   */
  private onCard(dn: string): boolean {
    const route = this.address();
    return (
      route.view === 'organizations' &&
      !!route.id &&
      comparableDn(route.id) === comparableDn(dn)
    );
  }
}
