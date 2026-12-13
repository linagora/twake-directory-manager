/**
 * The filters of a list (#409): an account's state, a group's type and list
 * type, and the organization, with or without its sub-organizations. They
 * keep or leave out rows the list read, in the browser: no request is made
 * to filter them, and a server that left entries out is said so by the list.
 *
 * @module twake-directory-manager/components/listFilters
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import { comparableDn, entryValue } from '../format';
import type { Translator } from '../i18n';
import { html, type SafeHtml } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';

/** The roles of the attributes a list is filtered by, in the order of their selects. */
const FILTER_ROLES = ['accountStatus', 'mailboxType', 'writePolicy'];

/** A value a filter offers, and its name. */
export interface FilterChoice {
  value: string;
  label: string;
}

/** What the rows are filtered by. */
export interface RowFilter {
  /** The value chosen for an attribute, by its name */
  values: Record<string, string>;
  /** The organization's path, when one is chosen */
  under?: string;
  /** Whether the organizations under it are kept too */
  subOrganizations: boolean;
  /** The attribute holding an entry's path */
  path?: string;
  /** What separates the organizations of a path: ` / ` */
  separator: string;
}

/**
 * The attributes an entity's list is filtered by, one select each: its
 * state, its group type, its list type, those its schema has.
 *
 * @param entity the entity listed
 * @returns their names
 */
export function filterAttributes(entity: EntityDescriptor): string[] {
  return FILTER_ROLES.map(role => roleAttribute(entity.schema, role)).filter(
    (name): name is string => !!name
  );
}

/** The values an entry holds in an attribute, as text. */
function valuesOf(entry: Entry, name: string): string[] {
  const value = entryValue(entry, name);
  return (Array.isArray(value) ? value : [value])
    .filter((item): item is string => item !== undefined)
    .map(String);
}

/**
 * Whether an entry lies in an organization, by its path, without regard to
 * case, as the directory compares a path: the organization itself, and what
 * lies under it unless left out. A path searched matches a substring, where
 * this does not: "Sales" is no Presales.
 *
 * @param path the entry's path
 * @param under the organization's
 * @param subOrganizations whether what lies under it counts
 * @param separator what separates the organizations of a path
 */
export function inOrganization(
  path: string,
  under: string,
  subOrganizations: boolean,
  separator: string
): boolean {
  const stored = path.toLowerCase();
  const wanted = under.toLowerCase();
  return (
    stored === wanted ||
    (subOrganizations && stored.startsWith(`${wanted}${separator}`))
  );
}

/**
 * Whether a row is kept by the filters: it holds each value chosen, and lies
 * in the organization chosen.
 *
 * @param entry the row's entry
 * @param filter what the rows are filtered by
 */
export function kept(entry: Entry, filter: RowFilter): boolean {
  for (const [name, value] of Object.entries(filter.values))
    if (
      !valuesOf(entry, name).some(
        held => comparableDn(held) === comparableDn(value)
      )
    )
      return false;
  if (filter.under === undefined || !filter.path) return true;
  return inOrganization(
    valuesOf(entry, filter.path)[0] ?? '',
    filter.under,
    filter.subOrganizations,
    filter.separator
  );
}

/**
 * What a filter offers: the states the schema names, in its order, then the
 * values the rows read hold, by name. A local administrator is offered the
 * types of their own entries; a state is offered before any row is read.
 *
 * @param entity the entity listed
 * @param name the attribute filtered
 * @param rows the rows read
 * @param chosen the value chosen, offered even when no row holds it
 * @param label the name of a value, as the column shows it
 * @returns the choices
 */
export function filterChoices(
  entity: EntityDescriptor,
  name: string,
  rows: [string, Entry][],
  chosen: string | undefined,
  label: (value: string) => string
): FilterChoice[] {
  const states = Object.values(entity.schema.attributes[name]?.states ?? {});
  const seen = new Set(states.map(comparableDn));
  const others = new Map<string, string>();
  for (const value of [
    ...rows.flatMap(([, entry]) => valuesOf(entry, name)),
    ...(chosen ? [chosen] : []),
  ])
    if (!seen.has(comparableDn(value))) others.set(comparableDn(value), value);
  const named = (value: string): FilterChoice => ({
    value,
    label: label(value),
  });
  return [
    ...states.map(named),
    ...[...others.values()]
      .map(named)
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

/**
 * The organizations offered to the organization filter: those of the rows
 * read and the organizations above them, by path.
 *
 * @param rows the rows read
 * @param path the attribute holding an entry's path
 * @param separator what separates the organizations of a path
 * @returns the paths, sorted
 */
export function organizationChoices(
  rows: [string, Entry][],
  path: string,
  separator: string
): string[] {
  const paths = new Set<string>();
  for (const [, entry] of rows) {
    const parts = (valuesOf(entry, path)[0] ?? '').split(separator);
    for (let end = 1; end <= parts.length; end++)
      if (parts[end - 1]) paths.add(parts.slice(0, end).join(separator));
  }
  return [...paths].sort((a, b) => a.localeCompare(b));
}

/** What the bar of filters shows. */
export interface FilterBar {
  translator: Translator;
  /** One select per attribute filtered by */
  selects: {
    name: string;
    label: string;
    choices: FilterChoice[];
    chosen?: string;
  }[];
  /** The organization filter, for an entity with a path */
  organization?: {
    label: string;
    under?: string;
    subOrganizations: boolean;
    choices: string[];
  };
  /** Whether a filter is set, which Clear filters resets */
  active: boolean;
}

/**
 * The bar of filters, under the search: one select per attribute that has
 * values to offer (a type is offered once rows are read), the organization
 * typed or picked among those read with whether its sub-organizations
 * count, and Clear filters while one is set.
 *
 * A field inside its label would be named by the label's text and its own
 * value, _Status All_: each is named by its label alone.
 *
 * @param bar what it shows
 * @returns the markup, empty when nothing is filtered by
 */
export function filterBarMarkup(bar: FilterBar): SafeHtml {
  const { translator, organization } = bar;
  const selects = bar.selects.filter(select => select.choices.length);
  if (!selects.length && !organization) return html``;
  const all = translator.t('list.filterAll');
  return html`<div class="dc-list-filters" role="group" aria-label="${translator.t(
    'list.filters'
  )}">
    ${selects.map(
      select => html`<label class="dc-filter">
        <span>${select.label}</span>
        <select class="dc-input" data-filter-by="${select.name}"
          aria-label="${select.label}">
          <option value="">${all}</option>
          ${select.choices.map(
            choice =>
              html`<option value="${choice.value}"${
                select.chosen &&
                comparableDn(select.chosen) === comparableDn(choice.value)
                  ? ' selected'
                  : ''
              }>${choice.label}</option>`
          )}
        </select>
      </label>`
    )}
    ${
      organization
        ? html`<label class="dc-filter">
            <span>${organization.label}</span>
            <input type="text" class="dc-input" data-filter-organization
              aria-label="${organization.label}"
              list="dc-list-organizations" autocomplete="off"
              value="${organization.under ?? ''}" placeholder="${all}" />
          </label>
          <datalist id="dc-list-organizations">${organization.choices.map(
            path => html`<option value="${path}"></option>`
          )}</datalist>
          <label class="dc-filter-check">
            <input type="checkbox" data-filter-subtree ${
              organization.subOrganizations ? 'checked' : ''
            } />
            <span>${translator.t('list.subOrganizations')}</span>
          </label>`
        : ''
    }
    ${
      bar.active
        ? html`<button type="button" class="dc-button" data-clear-filters>${translator.t(
            'list.clearFilters'
          )}</button>`
        : ''
    }
  </div>`;
}
