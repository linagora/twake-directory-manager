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
 * Where an organization stands once moved, for a server that does not say:
 * its own RDN under the organization it went to.
 *
 * @param dn where it stood
 * @param parent the organization it hung from
 * @param into the organization it went under
 */
function movedDn(dn: string, parent: string | undefined, into: string): string {
  if (!parent) return dn;
  const rdn = dn.slice(0, dn.length - parent.length).replace(/,\s*$/, '');
  return `${rdn},${into}`;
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
 * it holds nothing between two calls, and the console makes one.
 */
export class RenameActions {
  /** @param ctx the console, as an action sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Open _Rename <name>_: the new identifier, held to the rule a creation
   * applies, then the server's rename. A refusal, a taken identifier
   * included, is said under the field and the panel stays. Once renamed,
   * the card opens at its new address when the panel closes.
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
              <p class="dc-error" id="dc-rename-error" data-error hidden></p>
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
        const input = body.querySelector<HTMLInputElement>('#dc-rename-id');
        const submit = body.querySelector<HTMLButtonElement>(
          'button[type="submit"]'
        );
        body
          .querySelector('[data-cancel]')
          ?.addEventListener('click', () => ctx.panel.close());
        body.querySelector('form')?.addEventListener('submit', event => {
          event.preventDefault();
          if (!input || !submit || submit.disabled) return;
          const newId = input.value.trim();
          const problem = !newId
            ? t('form.fieldRequired')
            : newId === id
              ? t('rename.unchanged')
              : this.ruleProblem(entity, newId);
          if (problem) {
            sayError(body, problem);
            return;
          }
          sayError(body);
          submit.disabled = true;
          const send = (): Promise<RenameOutcome> =>
            ctx.api.renames.rename(entity, id, newId);
          background(
            async () => {
              try {
                const result = await send();
                renamed = newId;
                const done = t('rename.done', { old: id, new: newId });
                if (result.complete) {
                  ctx.toast(done);
                  ctx.panel.close(true);
                } else
                  this.unfinished(
                    body,
                    t('rename.unfinished', { old: id, new: newId }),
                    send,
                    done,
                    entity
                  );
              } catch (err) {
                submit.disabled = false;
                sayError(
                  body,
                  (err as { status?: number }).status === 409
                    ? t('rename.taken', { value: newId })
                    : explainRefusal(err, entity.schema, translator, name)
                        .message
                );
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
    const route = ctx.route();
    if (
      route.view !== 'entity' ||
      route.entity !== entity.key ||
      route.id !== id
    )
      return;
    ctx.record(`${entity.key}/${encodeURIComponent(renamed)}`, true);
    background(() => ctx.refresh(), 'renamed', ctx.report);
  }

  /**
   * The server renamed or moved the entry but left some of what names it
   * behind (`207`): the panel says so, and _Retry_ sends the same request,
   * which finishes it. A retry that finishes closes the panel; one that
   * does not, or fails, says so under the sentence.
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
        <p role="status" data-unfinished>${said}</p>
        <p class="dc-error" id="dc-unfinished-error" role="alert" data-error hidden></p>
        <div class="dc-form-actions">
          <button type="button" class="dc-button" data-cancel>${t(
            'app.close'
          )}</button>
          <button type="button" class="dc-button dc-button-primary" data-retry>${t(
            'app.retry'
          )}</button>
        </div>
      </div>`
    );
    const retry = body.querySelector<HTMLButtonElement>('[data-retry]');
    body
      .querySelector('[data-cancel]')
      ?.addEventListener('click', () => ctx.panel.close());
    retry?.focus();
    retry?.addEventListener('click', () => {
      if (retry.disabled) return;
      retry.disabled = true;
      sayError(body);
      background(
        async () => {
          try {
            const result = await again();
            if (result.complete) {
              ctx.toast(done);
              ctx.panel.close(true);
              return;
            }
            sayError(body, t('rename.stillUnfinished'));
          } catch (err) {
            sayError(
              body,
              explainRefusal(err, entity.schema, ctx.translator()).message
            );
          } finally {
            retry.disabled = false;
          }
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
   * before it answers. A refusal is said in the panel, which stays; once
   * moved, the tree is read again where it left and where it went, and the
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
    const address =
      typeof window === 'undefined' ? undefined : window.location.hash;
    let found: MoveTargets;
    try {
      found = await moveTargets(ctx);
    } catch (err) {
      ctx.toast((err as Error).message, true);
      return;
    }
    // Gone elsewhere, or another panel opened, while the tree was read.
    if (
      (typeof window !== 'undefined' && window.location.hash !== address) ||
      ctx.panel.isOpen()
    )
      return;
    const parent = parentDn(dn);
    const transit = ctx.rights().transit;
    // Into itself or below it is a loop, where it is already a move to
    // nowhere, the transit branch no organization's place: the server
    // refuses all three.
    const keep = (target: string): boolean =>
      !withinDn(target, dn) &&
      !(parent && comparableDn(target) === comparableDn(parent)) &&
      !(transit && withinDn(target, transit));
    const listed =
      'listed' in found
        ? found.listed.filter(target => keep(target.dn))
        : undefined;
    const search = 'search' in found ? found.search : undefined;
    let target: Target | undefined;
    let running = false;
    let moved: { dn: string; into: string } | undefined;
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
        body.querySelector('form')?.addEventListener('submit', event => {
          event.preventDefault();
          const into = target;
          const submit = submitOf();
          if (!into || running) return;
          running = true;
          if (submit) submit.disabled = true;
          sayError(body);
          const send = (): Promise<RenameOutcome> =>
            ctx.api.renames.moveOrganization(dn, into.dn);
          background(
            async () => {
              try {
                const result = await send();
                moved = {
                  dn: result.dn || movedDn(dn, parent, into.dn),
                  into: into.dn,
                };
                const done = t('orgMove.done', {
                  name: path,
                  organization: into.label,
                });
                if (result.complete) {
                  ctx.toast(done);
                  ctx.panel.close(true);
                } else
                  this.unfinished(
                    body,
                    t('orgMove.unfinished', {
                      name: path,
                      organization: into.label,
                    }),
                    send,
                    done,
                    entity
                  );
              } catch (err) {
                running = false;
                if (submit) submit.disabled = false;
                sayError(
                  body,
                  (err as { status?: number }).status === 503
                    ? t('orgMove.unavailable')
                    : explainRefusal(err, entity.schema, ctx.translator(), path)
                        .message
                );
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
    });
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
    const { ctx } = this;
    const route = ctx.route();
    if (
      route.view !== 'organizations' ||
      !route.id ||
      comparableDn(route.id) !== comparableDn(dn)
    )
      return;
    const tree = ctx.tree();
    if (tree) {
      if (parent) await tree.refresh(parent).catch(() => []);
      await tree.refresh(moved.into).catch(() => []);
    }
    ctx.record(`organizations/${encodeURIComponent(moved.dn)}`, true);
    await ctx.refresh();
  }
}
