/**
 * _Apply a password policy…_ on the accounts selected in a list (#426): one
 * policy, or the default one, applied to each in turn, those refused listed
 * by identifier with why.
 *
 * @module twake-directory-manager/actions/policies
 */

import {
  chosenPolicy,
  policyOptions,
  type PolicyChoice,
} from '../components/policyField';
import { bulkPanel, bulkWritable } from '../console/bulk';
import type { ConsoleContext } from '../console/context';
import { explainRefusal, readFailure } from '../format';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';

/**
 * The panel applying a policy to a selection. A class given the context, as
 * the other actions are: it holds nothing between two panels, so the console
 * makes one and asks it each time.
 */
export class PolicyActions {
  /** @param ctx the console, as an action sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Apply a policy to the accounts selected the caller writes, one after the
   * other, the panel counting them as it goes. The list offers it only to
   * whoever manages the policies (see `ListsView`): the server reads the
   * policy as the caller, and refuses whoever cannot.
   *
   * @param entity the entity listed
   * @param selected the accounts selected, by identifier
   * @returns whether any account changed, once the panel is closed
   */
  async applyMany(
    entity: EntityDescriptor,
    selected: [string, Entry][]
  ): Promise<boolean> {
    const { ctx } = this;
    const t = ctx.t;
    const { kept, leftOut } = bulkWritable(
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
    let policies: PolicyChoice[];
    try {
      ({ policies } = await ctx.api.passwordPolicies());
    } catch (err) {
      ctx.toast(readFailure(err, ctx.translator()).message, true);
      return false;
    }
    // Gone elsewhere, or another panel opened, while the policies were read:
    // not opened over it.
    if (
      (typeof window !== 'undefined' && window.location.hash !== address) ||
      ctx.panel.isOpen()
    )
      return false;
    const total = kept.length;
    ctx.panel.open(t('bulk.policyTitle', { count: total }), body =>
      render(
        body,
        html`
          <form class="dc-form">
            ${leftOut ? html`<p class="dc-hint">${leftOut}</p>` : ''}
            <div class="dc-field">
              <label for="dc-bulk-policy">${t('policyField.label')}</label>
              <select id="dc-bulk-policy" class="dc-input">${policyOptions(
                policies,
                '',
                ctx.translator()
              )}</select>
            </div>
            <p class="dc-hint" role="status" data-bulk-progress></p>
            <div class="dc-form-actions">
              <button type="button" class="dc-button" data-cancel>${t(
                'app.cancel'
              )}</button>
              <button type="submit" class="dc-button dc-button-primary">${t(
                'bulk.policyApply'
              )}</button>
            </div>
          </form>`
      )
    );
    const body = ctx.panel.parts().body;
    if (!ctx.panel.isOpen() || !body) return false;
    const action = bulkPanel(ctx.panel);
    const select = body.querySelector<HTMLSelectElement>('#dc-bulk-policy');
    const progress = body.querySelector<HTMLElement>('[data-bulk-progress]');
    const buttons = Array.from(body.querySelectorAll('button'));
    body
      .querySelector('[data-cancel]')
      ?.addEventListener('click', () => ctx.panel.close());
    body.querySelector('form')?.addEventListener('submit', event => {
      event.preventDefault();
      if (!select || select.disabled) return;
      select.disabled = true;
      for (const button of buttons) button.disabled = true;
      const policy = chosenPolicy(select.value);
      action.start();
      background(
        async (): Promise<void> => {
          const refused: string[] = [];
          let done = 0;
          // Said once each account is through, up to the last.
          const count = (): void => {
            if (progress && action.own())
              progress.textContent = t('bulk.progress', { done, count: total });
          };
          try {
            count();
            for (const [id, entry] of kept) {
              try {
                await ctx.api.passwordPolicy.assign(String(entry.dn), policy);
              } catch (err) {
                refused.push(
                  `${id}: ${
                    explainRefusal(err, entity.schema, ctx.translator(), id)
                      .message
                  }`
                );
              }
              done++;
              count();
            }
          } finally {
            action.finish(done > refused.length);
          }
          const applied = total - refused.length;
          if (applied)
            ctx.toast(
              policy
                ? t('bulk.policyDone', { count: applied, policy })
                : t('bulk.defaultPolicyDone', { count: applied })
            );
          if (!action.own()) return;
          if (!refused.length) {
            ctx.panel.close(true);
            return;
          }
          render(
            body,
            html`
              <div class="dc-form">
                <p>${t('bulk.refused', { count: refused.length })}</p>
                <ul class="dc-confirm-items">${refused.map(
                  line => html`<li>${line}</li>`
                )}</ul>
                <div class="dc-form-actions">
                  <button type="button" class="dc-button dc-button-primary" data-close>${t(
                    'app.close'
                  )}</button>
                </div>
              </div>`
          );
          body
            .querySelector('[data-close]')
            ?.addEventListener('click', () => ctx.panel.close(true));
        },
        'bulkApplyPolicy',
        ctx.report
      );
    });
    return action.settled;
  }
}
