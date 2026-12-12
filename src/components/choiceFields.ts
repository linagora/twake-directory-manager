/**
 * The form's fields that offer a choice among values the console knows: a
 * yes-or-no attribute, and how long before a scheduled disable or deletion
 * the server reminds of it. A select each, whose value `EntityForm` stores
 * as it stores a typed one.
 *
 * @module twake-directory-manager/components/choiceFields
 */

import type { Translator } from '../i18n';
import { html, type SafeHtml } from '../shared/html';

/**
 * Roles of the fields a long creation form shows though the schema does not
 * require them: an account's mailbox and its password, which it is created
 * with as a rule. Its aliases are not: an account rarely starts with any.
 */
export const SHOWN_ROLES = [
  'primaryEmail',
  'emailQuota',
  'emailQuotaSize',
  'password',
  'passwordReset',
  'accountStatus',
];

/** The delays offered, in days: what deployments ask for, and few enough to read at once. */
const REMINDER_DAYS = ['7', '14', '30'];

/**
 * A yes-or-no attribute: Yes, No, or nothing, which leaves it unset.
 *
 * @param name the attribute
 * @param stored its value, `TRUE` or `FALSE` in any case, or none
 * @param translator the interface's words
 */
export function booleanSelect(
  name: string,
  stored: string | undefined,
  translator: Translator
): SafeHtml {
  const value = (stored ?? '').toUpperCase();
  return html`<select id="dc-field-${name}" name="${name}" class="dc-input">
      <option value="">${translator.t('form.none')}</option>
      <option value="TRUE"${value === 'TRUE' ? ' selected' : ''}>${translator.t(
        'form.true'
      )}</option>
      <option value="FALSE"${value === 'FALSE' ? ' selected' : ''}>${translator.t(
        'form.false'
      )}</option>
    </select>`;
}

/**
 * How long before a scheduled disable or deletion the server reminds of it,
 * for an attribute carrying ldap-rest's `accountReminderDays` role (#427).
 * _Deployment default_ writes nothing, and the server's own delays
 * (`--twake-lifecycle-reminder-days`) apply; _No reminder_ writes `0`, which
 * the server reads as none at all whatever else the attribute holds. A
 * value the console does not offer, written elsewhere, is kept as an option
 * of its own, so that saving the form does not change it unasked.
 *
 * @param name the attribute
 * @param stored its values, as the entry holds them
 * @param translator the interface's words
 */
export function reminderSelect(
  name: string,
  stored: string[],
  translator: Translator
): SafeHtml {
  const current = reminderKey(stored);
  const offered = ['', '0', ...REMINDER_DAYS];
  const label = (value: string): string => reminderChoice(value, translator);
  const values = offered.includes(current) ? offered : [...offered, current];
  return html`<select id="dc-field-${name}" name="${name}" class="dc-input">
      ${values.map(
        value =>
          html`<option value="${value}"${
            value === current ? ' selected' : ''
          }>${label(value)}</option>`
      )}
    </select>`;
}

/**
 * What a reminder's values say, as the form offers them and the card shows
 * them: _Deployment default_ for none, _No reminder_ for a `0` among them,
 * the delays otherwise, rather than the bare numbers stored.
 *
 * @param stored the values, as the entry holds them
 * @param translator the interface's words
 */
export function reminderLabel(
  stored: string[],
  translator: Translator
): string {
  return reminderChoice(reminderKey(stored), translator);
}

/** The choice values stand for: `0` when one is, all of them otherwise. */
function reminderKey(stored: string[]): string {
  return stored.includes('0') ? '0' : stored.join(',');
}

/** The words of one choice of the select. */
function reminderChoice(value: string, translator: Translator): string {
  if (value === '') return translator.t('reminder.default');
  if (value === '0') return translator.t('reminder.none');
  return REMINDER_DAYS.includes(value)
    ? translator.t('reminder.days', { count: Number(value) })
    : translator.t('reminder.daysList', { days: value.split(',').join(', ') });
}

/**
 * The values a reminder choice stores: one delay, or the several of a value
 * kept as it was.
 *
 * @param chosen the select's value
 */
export function reminderValues(chosen: string): string[] {
  return chosen === '' ? [] : chosen.split(',');
}
