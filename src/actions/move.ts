/**
 * Move to…, on the entries selected in the list of accounts or of groups:
 * into one organization the caller writes, one after the other (#417).
 *
 * @module twake-directory-manager/actions/move
 */

import { SEARCH_MINIMUM } from '../components/EntityList';
import { GroupPicker, type GroupChoice } from '../components/GroupPicker';
import {
  bulkCount,
  bulkMovable,
  bulkPanel,
  bulkProgressMarkup,
  bulkRefusals,
  type BulkPanel,
} from '../console/bulk';
import type { ConsoleContext } from '../console/context';
import { moveTargets, type MoveTargets } from '../console/targets';
import { explainRefusal } from '../format';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';

/**
 * Move to… on a list's selection. A class given the context, as the other
 * actions are: it holds nothing between two calls, and the console makes
 * one.
 */
export class MoveActions {
  /** @param ctx the console, as an action sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Move the entries selected into the organization chosen, one request an
   * entry through the route Claim… and Hand over take, the panel counting
   * them as it goes; those refused are listed by identifier, with why.
   *
   * The organizations offered are Claim…'s (see {@link moveTargets}): those
   * the caller writes, the transit branch left out. Moving an entry out of
   * the caller's organizations is a hand-over, which says whom it is for;
   * the server would refuse it here. An entry waiting in transit is left
   * out: it is claimed (see `Rights.moves`).
   *
   * @param entity the entity listed
   * @param selected the entries selected, by identifier
   * @returns whether any entry moved, once the panel is closed
   */
  async moveMany(
    entity: EntityDescriptor,
    selected: [string, Entry][]
  ): Promise<boolean> {
    const { ctx } = this;
    const t = ctx.t;
    const { kept, leftOut } = bulkMovable(
      ctx.rights(),
      ctx.translator(),
      entity,
      selected
    );
    if (!kept.length) {
      if (leftOut) ctx.toast(leftOut, true);
      return false;
    }
    const address =
      typeof window === 'undefined' ? undefined : window.location.hash;
    let found: MoveTargets;
    try {
      found = await moveTargets(ctx);
    } catch (err) {
      ctx.toast((err as Error).message, true);
      return false;
    }
    // Gone elsewhere, or another panel opened, while the tree was read: not
    // opened over it.
    if (
      (typeof window !== 'undefined' && window.location.hash !== address) ||
      ctx.panel.isOpen()
    )
      return false;
    const total = kept.length;
    const listed = 'listed' in found ? found.listed : undefined;
    // The organization chosen: the select's first, or none until the
    // search finds one.
    let target = listed?.[0];
    let running = false;
    // Over a tree too wide to list, the organizations are searched, as
    // Claim… searches them, the one found held as a token.
    const picker =
      'search' in found
        ? new GroupPicker({
            report: ctx.report,
            announce: ctx.announce,
            translator: ctx.translator(),
            single: true,
            words: {
              field: t('transit.target'),
              hint: t('transit.search', { count: SEARCH_MINIMUM }),
            },
            search: found.search,
            field: {
              none: t('bulk.moveNone'),
              onChange: (chosen: GroupChoice[]): void => {
                target = chosen[0]
                  ? { dn: chosen[0].dn, label: chosen[0].label }
                  : undefined;
                const submit = ctx.panel
                  .parts()
                  .body?.querySelector<HTMLButtonElement>(
                    'button[type="submit"]'
                  );
                if (submit) submit.disabled = running || !target;
              },
            },
          })
        : undefined;
    ctx.panel.open(t('bulk.move', { count: total }), body => {
      if (listed && listed.length === 0) {
        render(body, html`<p class="dc-empty">${t('bulk.moveNoTarget')}</p>`);
        return;
      }
      render(
        body,
        html`
          <form class="dc-form">
            ${leftOut ? html`<p class="dc-hint">${leftOut}</p>` : ''}
            ${
              listed
                ? html`
                <div class="dc-field">
                  <label for="dc-move-target">${t('transit.target')}</label>
                  <select id="dc-move-target" class="dc-input">
                    ${listed.map(
                      organization =>
                        html`<option value="${organization.dn}">${organization.label}</option>`
                    )}
                  </select>
                </div>`
                : html`<div data-move-picker></div>`
            }
            ${bulkProgressMarkup(total)}
            <div class="dc-form-actions">
              <button type="button" class="dc-button" data-cancel>${t(
                'app.cancel'
              )}</button>
              <button type="submit" class="dc-button dc-button-primary"${
                target ? '' : html` disabled`
              }>${t('bulk.move', { count: total })}</button>
            </div>
          </form>`
      );
      const holder = body.querySelector<HTMLElement>('[data-move-picker]');
      if (holder && picker) picker.render(holder);
    });
    if (!ctx.panel.isOpen()) return false;
    const action = bulkPanel(ctx.panel);
    const body = ctx.panel.parts().body;
    const form = body?.querySelector('form');
    // No organization to offer: the panel says so and holds no work, so its
    // close settles the action (bulkPanel's `whenClosed`), nothing having
    // changed.
    if (!body || !form) return action.settled;
    const submit = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    );
    const cancel = form.querySelector<HTMLButtonElement>('[data-cancel]');
    const select = form.querySelector<HTMLSelectElement>('#dc-move-target');
    select?.addEventListener('change', () => {
      target = listed?.find(organization => organization.dn === select.value);
    });
    cancel?.addEventListener('click', () => ctx.panel.close());
    form.addEventListener('submit', event => {
      event.preventDefault();
      const into = target;
      if (!into || running) return;
      running = true;
      if (submit) submit.disabled = true;
      if (cancel) cancel.disabled = true;
      if (select) select.disabled = true;
      for (const input of Array.from(form.querySelectorAll('input')))
        input.disabled = true;
      action.start();
      background(
        () => this.run(entity, kept, into, leftOut, action),
        'bulkMove',
        ctx.report
      );
    });
    return action.settled;
  }

  /**
   * Move each entry kept, counting them in the panel, then say how many
   * went and list those not moved, refused or not reached, in place of the
   * form.
   *
   * @param entity the entity listed
   * @param kept the entries the caller may move
   * @param into the organization chosen
   * @param leftOut the sentence saying who was left out, said again
   * @param action the panel the action holds
   */
  private async run(
    entity: EntityDescriptor,
    kept: [string, Entry][],
    into: { dn: string; label: string },
    leftOut: string | undefined,
    action: BulkPanel
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const body = ctx.panel.parts().body;
    const total = kept.length;
    const count = (done: number): void => {
      if (body && action.own())
        bulkCount(
          body,
          t('bulk.progressEntries', { done, count: total }),
          done,
          total
        );
    };
    const refused: string[] = [];
    let done = 0;
    let moved = 0;
    try {
      for (const [id] of kept) {
        count(done);
        try {
          await ctx.api.move(entity, id, into.dn);
          moved++;
        } catch (err) {
          // Unlike Claim…, whose entry leaves the transit branch, a refusal
          // here does not say whether the organization the entry leaves or
          // the one chosen was refused, both found the caller's when the
          // panel opened: no organization is named, and the server's words
          // are said.
          refused.push(
            `${id}: ${
              explainRefusal(err, entity.schema, ctx.translator()).message
            }`
          );
        }
        done++;
      }
      count(done);
    } catch {
      // The console failed, rather than a move: the entries not reached are
      // said not moved, refused or not, rather than leave the progress held
      // on screen.
      for (const [id] of kept.slice(done))
        refused.push(`${id}: ${t('app.error')}`);
    } finally {
      action.finish(moved > 0);
    }
    if (moved)
      ctx.toast(t('bulk.moved', { count: moved, organization: into.label }));
    // The panel was taken meanwhile, by another opened over it: a page left
    // does not close work under way (bulkPanel's guard).
    if (!action.own() || !body) return;
    if (!refused.length) {
      ctx.panel.close(true);
      return;
    }
    bulkRefusals(
      body,
      {
        leftOut,
        heading: t('bulk.notMoved', { count: refused.length }),
        close: t('app.close'),
      },
      refused,
      () => ctx.panel.close(true)
    );
  }
}
