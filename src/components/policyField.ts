/**
 * The password policy applied to an account, chosen on its form and for a
 * selection of accounts (#426), written through ldap-rest's `assignPolicy`
 * (`pwdPolicySubentry`), not saved with the account's attributes.
 *
 * _Default policy_ comes first and writes `null`: the account names none,
 * and the directory applies its default one. ldap-rest 2.10.0 does not tell
 * an account naming the default policy from one naming none
 * (linagora/ldap-rest#913), so the default policy is offered once, as
 * _Default policy_, and an account it applies to shows that choice; the
 * field writes only when its choice changes, which leaves an account as it
 * was whatever the server could not say.
 *
 * @module twake-directory-manager/components/policyField
 */

import type { Translator } from '../i18n';
import { html, render, type SafeHtml } from '../shared/html';

/** A policy as the choice names it. */
export interface PolicyChoice {
  cn: string;
  /** The directory's default policy, offered as _Default policy_ */
  isDefault?: boolean;
}

/** The id of the select, which its label names. */
const FIELD_ID = 'dc-field-password-policy';

/**
 * The options of a policy select: _Default policy_, naming the default one
 * when the server says which, then every other policy by its name.
 *
 * @param policies the policies, sorted by name
 * @param selected the name of the policy chosen; empty for the default one
 * @param translator the interface's words
 */
export function policyOptions(
  policies: PolicyChoice[],
  selected: string,
  translator: Translator
): SafeHtml {
  const fallback = policies.find(policy => policy.isDefault);
  const option = (value: string, label: string): SafeHtml =>
    html`<option value="${value}"${
      value === selected ? ' selected' : ''
    }>${label}</option>`;
  return html`${option(
    '',
    fallback
      ? translator.t('policyField.defaultNamed', { policy: fallback.cn })
      : translator.t('policyField.default')
  )}${policies
    .filter(policy => !policy.isDefault)
    .map(policy => option(policy.cn, policy.cn))}`;
}

/**
 * What the choice writes: the policy's name, `null` for the default one.
 *
 * @param value the select's value
 */
export function chosenPolicy(value: string): string | null {
  return value || null;
}

/**
 * The _Password policy_ field of an account's form. Put before the form's
 * buttons once the form is drawn: `EntityForm` writes the account's
 * attributes, and the policy goes through a route of its own, after them.
 * Inert until the policies and the account's are read.
 */
export class PolicyField {
  private select: HTMLSelectElement | null = null;
  /** The choice shown first, which the field leaves as it is */
  private initial = '';

  /**
   * @param translator the interface's words
   * @param read the policies, and the name of the one applied to the
   *   account (empty for the default one or none the server names)
   */
  constructor(
    private readonly translator: Translator,
    private readonly read: () => Promise<{
      policies: PolicyChoice[];
      applied: string;
    }>
  ) {}

  /**
   * Draw the field in a form drawn already, then fill it once read. A
   * failure to read is said in place of the select, and nothing is written.
   *
   * @param container what holds the form
   */
  async mount(container: HTMLElement): Promise<void> {
    const t = this.translator.t.bind(this.translator);
    const actions = container.querySelector('.dc-form-actions');
    if (!actions) return;
    const field = document.createElement('div');
    field.className = 'dc-field';
    field.dataset.policyField = '';
    render(
      field,
      html`<label for="${FIELD_ID}">${t('policyField.label')}</label>
        <select id="${FIELD_ID}" class="dc-input" disabled>
          <option value="">${t('app.loading')}</option>
        </select>`
    );
    actions.before(field);
    this.select = field.querySelector('select');
    let read: { policies: PolicyChoice[]; applied: string };
    try {
      read = await this.read();
    } catch {
      this.select = null;
      render(
        field,
        html`<p class="dc-muted" data-policy-failed>${t('policyField.failed')}</p>`
      );
      return;
    }
    const select = this.select;
    if (!select) return;
    const named = read.policies.find(
      policy => policy.cn === read.applied && !policy.isDefault
    );
    this.initial = named?.cn ?? '';
    render(select, policyOptions(read.policies, this.initial, this.translator));
    select.disabled = false;
  }

  /**
   * The choice to write once the account is saved: none when it did not
   * change, `null` for the default policy.
   */
  chosen(): string | null | undefined {
    const select = this.select;
    if (!select || select.disabled || select.value === this.initial)
      return undefined;
    return chosenPolicy(select.value);
  }
}
