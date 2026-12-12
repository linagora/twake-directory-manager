/**
 * The state an account is created in (#418), offered by the creation form
 * where its entity declares a status attribute with states. The form writes
 * the status in the creation itself, as Change state writes it later (the
 * state's DN, replacing the attribute's value): one request, and no moment
 * when the account is Active before it is disabled.
 *
 * @module twake-directory-manager/components/stateField
 */

import { hasRole } from '../api/ConsoleApiClient';
import { pointerLabel, toList } from '../format';
import type { Translator } from '../i18n';
import { html, type SafeHtml } from '../shared/html';
import type { EntityDescriptor, SchemaAttribute } from '../types';
import { stateLabel } from './EntityDetail';

/** What names a state: the interface's words, and the entities holding the deployment's own labels */
interface Shown {
  translator: Translator;
  entities?: EntityDescriptor[];
  /** The entry edited: the state is chosen at creation only */
  entry?: unknown;
}

/**
 * A state's name as Change state, the card and the lists say it: the label
 * its reference entry has in the deployment, or the catalogue's.
 */
function nameOf(shown: Shown, state: string, dn: string): string {
  const { translator, entities } = shown;
  return (
    pointerLabel(entities ?? [], dn, translator.language) ??
    stateLabel(translator, state)
  );
}

/** The states a creation form offers: those of an account's status attribute. */
function statesOf(attr: SchemaAttribute): Record<string, string> | undefined {
  const states = hasRole(attr, 'accountStatus') ? attr.states : undefined;
  return states && Object.keys(states).length > 0 ? states : undefined;
}

/** Whether a creation chooses this attribute's value: it is an account's status. */
export function offers(attr: SchemaAttribute): boolean {
  return statesOf(attr) !== undefined;
}

/**
 * What a state means, in a line, from the catalogue; none for a state the
 * deployment invented (Change state also reads the reference entry's own
 * description, which a form does not fetch).
 */
function helpOf(
  states: Record<string, string>,
  dn: string | undefined,
  translator: Translator
): string | undefined {
  const state = Object.keys(states).find(key => states[key] === dn);
  if (!state) return undefined;
  const key = `status.help.${state}`;
  const line = translator.t(key);
  return line === key ? undefined : line;
}

/**
 * Whether the attribute is the status of an account a creation chooses, and
 * if it is, how its field reads: the select of the states, each valued by
 * the DN it is stored as, and the help line of the one selected.
 *
 * @param name the attribute
 * @param attr the schema attribute
 * @param current the DN selected
 * @param shown the translator, and the entities that name the states
 * @returns the field's parts, or undefined for any other attribute
 */
export function field(
  name: string,
  attr: SchemaAttribute,
  current?: string,
  shown?: Shown
): { control: SafeHtml; hint?: string } | undefined {
  const states = statesOf(attr);
  if (!states || shown?.entry) return undefined;
  const options = Object.entries(states).map(
    ([state, dn]) =>
      html`<option value="${dn}"${dn === current ? ' selected' : ''}>${
        shown ? nameOf(shown, state, dn) : state
      }</option>`
  );
  return {
    control: html`<select id="dc-field-${name}" name="${name}" class="dc-input">${options}</select>`,
    hint: shown && helpOf(states, current, shown.translator),
  };
}

/**
 * The value a creation starts a status with: Active (the `enabled` state, or
 * the first the schema declares) unless the form already holds one, from a
 * draft or a preset. Held rather than left to the server's default: the
 * status is required, and a form holding nothing is refused.
 *
 * @param attr the schema attribute
 * @param stored what the entry or preset holds of it, as it reads it
 * @param shown the form's options: an edit holds what the entry holds
 */
export function starting(
  attr: SchemaAttribute,
  stored: unknown,
  shown?: Shown
): string[] {
  const held = toList(stored);
  const states = statesOf(attr);
  if (!states || held.length > 0 || shown?.entry) return held;
  return [states.enabled ?? Object.values(states)[0] ?? ''];
}

/**
 * Keep the help line under the state chosen, as the select changes.
 *
 * @param wrapper the field's element
 * @param attr the schema attribute
 * @param shown the translator, for the help
 */
export function bindHelp(
  wrapper: HTMLElement,
  attr: SchemaAttribute,
  shown: Shown
): void {
  const states = statesOf(attr);
  if (shown.entry) return;
  const select = wrapper.querySelector('select');
  const line = wrapper.querySelector('[data-hint]');
  if (!states || !select || !line) return;
  select.addEventListener('change', () => {
    line.textContent = helpOf(states, select.value, shown.translator) ?? '';
  });
}

/**
 * Take the state chosen out of the values of a creation. ldap-rest refuses a
 * status in the creation (the attribute is computed: it answers 400, linagora/
 * ldap-rest#916 asks that a declared state be accepted), so the account is
 * created without it and put in the state afterwards, as Change state does.
 * Active is the server's default: nothing is to be done for it.
 *
 * @param entity the entity created
 * @param values what the form holds
 * @returns the values to create with, and the state to set once created
 */
export function withoutState(
  entity: EntityDescriptor,
  values: Record<string, string | string[]>
): { values: Record<string, string | string[]>; state?: string } {
  const name = entity.accountStatus;
  const states = name ? entity.schema.attributes[name]?.states : undefined;
  if (!name || !states || !(name in values)) return { values };
  const { [name]: chosen, ...rest } = values;
  const state = Object.keys(states).find(key => states[key] === chosen);
  // What the server stores when none is named: the attribute's default,
  // Active where it declares none.
  const stored = entity.schema.attributes[name]?.default ?? states.enabled;
  return { values: rest, state: chosen === stored ? undefined : state };
}

/**
 * A state's name as Change state says it, for a message.
 *
 * @param entity the entity created
 * @param state the state's key
 * @param shown the translator and the entities
 */
export function stateName(
  entity: EntityDescriptor,
  state: string,
  shown: Shown
): string {
  const name = entity.accountStatus;
  const dn = name ? entity.schema.attributes[name]?.states?.[state] : undefined;
  return nameOf(shown, state, dn ?? '');
}
