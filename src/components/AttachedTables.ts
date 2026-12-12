/**
 * The people and the groups attached to an organization, as two tables.
 *
 * "Who is in this department?" is what an organization card is opened to
 * answer. A row of identifier chips mixing accounts and groups answered it
 * with names nobody uses and no count: each kind gets a table of its own,
 * with the columns the lists use for it — the full name, the address, the
 * position and the state of an account, the name, the address and the type
 * of a group — and each row leads to the entry's card.
 *
 * The tables are the lists' tables without the search, the selection or the
 * paging: an organization's attached entries are what the server lists in
 * one answer, and it says when it left some out.
 *
 * @module twake-directory-manager/components/AttachedTables
 */

import {
  accountState,
  attributeLabel,
  displayValue,
  ownValueLabel,
  stateMarkup,
} from '../format';
import { hasRole, roleAttribute } from '../api/ConsoleApiClient';
import { EntityList } from './EntityList';
import type { Translator } from '../i18n';
import type {
  AttachedEntries,
  AttachedEntry,
  EntityDescriptor,
} from '../types';
import { html, type SafeHtml } from '../shared/html';
import { dataTable } from '../ui/table';

/** The two tables: accounts, and groups. */
export type AttachedKind = 'people' | 'groups';

/** The roles of a table's columns, its name column first. */
const COLUMNS: Record<AttachedKind, string[]> = {
  people: ['displayName', 'primaryEmail', 'position', 'accountStatus'],
  groups: ['identifier', 'primaryEmail', 'mailboxType'],
};

export interface AttachedOptions {
  /** Entities the console knows, to name the columns and lead to the cards */
  entities: EntityDescriptor[];
  /** What the server listed */
  members: AttachedEntries;
  translator: Translator;
  /** Name of the organization, for the tables that list no one */
  name: string;
  /** Readable name of the entry a pointer lands on, when one is known */
  pointerLabel?: (dn: string) => string | undefined;
  /**
   * Create an entry of this kind in the organization, when the caller may:
   * the button stands in the table's heading
   */
  onCreate?: Partial<Record<AttachedKind, () => void>>;
  /**
   * List everyone in the organization, its sub-organizations included, when
   * the table cannot: it holds only the people attached here directly
   */
  onListEveryone?(): void;
  /** Open a card, given the address `EntityList.entryHref` gives it */
  onOpen(href: string): void;
  /**
   * What a row offers besides its card, as a button at its end — Claim… on
   * what waits in transit — on the entries `offered` accepts
   */
  rowAction?: {
    label: string;
    /**
     * Its name for a screen reader, which reads every row's button the
     * same otherwise: _Claim Bob Schneider_
     */
    named(name: string): string;
    offered(entry: AttachedEntry, entity: EntityDescriptor): boolean;
    run(entry: AttachedEntry, entity: EntityDescriptor): void;
  };
  /**
   * The _For_ column of what waits in transit: the organization each entry
   * is handed over to, by its path, and the note left with it (#421)
   */
  address?: {
    /** The column's heading */
    heading: string;
    /** What an entry handed over to no organization says */
    anyone: string;
    /** An organization's path, from its DN */
    pathOf(dn: string): string;
  };
  /** Leave out a table with no row, rather than say that no one is there */
  hideEmpty?: boolean;
  /**
   * The caller's scope may hide some of what is attached: the server lists
   * only the entries of the branches they administer. An empty table then
   * says that none of theirs is there, not that no one is
   */
  partial?: boolean;
  /** Why the entries could not be read, said in place of the tables */
  failure?: string;
}

/**
 * Whether an entity is one of groups: the groups themselves, or a flat
 * entity holding members, as team mailboxes do.
 *
 * @param entity the entity
 * @returns true for a group-like entity
 */
export function groupLike(entity: EntityDescriptor): boolean {
  return (
    entity.kind === 'group' ||
    Object.values(entity.schema.attributes).some(attr =>
      hasRole(attr, 'members')
    )
  );
}

/**
 * The entity a table stands for: the first of its kind that is attached to
 * organizations, else the first of its kind. Its schema names the columns,
 * and New user here or New group here creates one of its entries.
 *
 * @param entities entities the console knows
 * @param kind the table
 * @returns the entity, or undefined when the directory has none of the kind
 */
export function attachedEntity(
  entities: EntityDescriptor[],
  kind: AttachedKind
): EntityDescriptor | undefined {
  const candidates = entities.filter(
    entity =>
      entity.kind !== 'organization' &&
      (kind === 'groups') === groupLike(entity)
  );
  const linked = candidates.filter(entity => entity.organizationLink);
  // The groups themselves before a flat entity holding members.
  return (
    linked.find(entity => entity.kind === 'group') ?? linked[0] ?? candidates[0]
  );
}

/**
 * The object class that tells a table's entries from the other table's: the
 * first one the schema of the entity it stands for gives its entries, and
 * the other's does not. The subnodes endpoint asked for it caps and counts
 * that kind on its own, where both asked at once share one cap and one
 * count, which says nothing of which kind it cut.
 *
 * @param entities entities the console knows
 * @param kind the table
 * @returns the class, or undefined when the schemas do not tell them apart
 */
export function attachedClass(
  entities: EntityDescriptor[],
  kind: AttachedKind
): string | undefined {
  const classes = (entity: EntityDescriptor | undefined): string[] => {
    const name = Object.keys(entity?.schema.attributes ?? {}).find(
      attribute => attribute.toLowerCase() === 'objectclass'
    );
    const fallback = name ? entity?.schema.attributes[name].default : undefined;
    return (Array.isArray(fallback) ? fallback : [])
      .map(String)
      .filter(value => value.toLowerCase() !== 'top');
  };
  const own = classes(attachedEntity(entities, kind));
  const other = classes(
    attachedEntity(entities, kind === 'people' ? 'groups' : 'people')
  ).map(value => value.toLowerCase());
  return own.find(value => !other.includes(value.toLowerCase()));
}

/** How many blocks were made: their headings' ids tell them apart on a page. */
let instances = 0;

export class AttachedTables {
  /** Tells this block's headings from another's on the same page */
  private readonly instance: number;
  private readonly options: AttachedOptions;

  constructor(options: AttachedOptions) {
    this.instance = ++instances;
    this.options = options;
  }

  /** The entity holding an attached entry, when the console knows it. */
  private entityOf(entry: AttachedEntry): EntityDescriptor | undefined {
    return entry.entity
      ? this.options.entities.find(entity => entity.key === entry.entity)
      : undefined;
  }

  /**
   * The table an entry goes in. An entry no entity holds is listed with the
   * people, by its name.
   */
  private kindOf(entry: AttachedEntry): AttachedKind {
    const entity = this.entityOf(entry);
    return entity && groupLike(entity) ? 'groups' : 'people';
  }

  /** The entity a table's columns are named after. */
  private lead(kind: AttachedKind): EntityDescriptor | undefined {
    return attachedEntity(this.options.entities, kind);
  }

  /**
   * The attribute a column reads in an entity: the one carrying its role,
   * the identifier being the entity's main attribute.
   */
  private attribute(
    entity: EntityDescriptor,
    role: string
  ): string | undefined {
    return role === 'identifier'
      ? entity.mainAttribute
      : roleAttribute(entity.schema, role);
  }

  /** The entries of each table, in the order the server listed them. */
  rows(): Record<AttachedKind, AttachedEntry[]> {
    const rows: Record<AttachedKind, AttachedEntry[]> = {
      people: [],
      groups: [],
    };
    for (const entry of this.options.members.entries)
      rows[this.kindOf(entry)].push(entry);
    return rows;
  }

  /** Both tables. */
  markup(): SafeHtml {
    const { failure } = this.options;
    if (failure !== undefined)
      return html`
      <section class="dc-card dc-attached" data-attached-failure>
        <p class="dc-empty dc-error-block">${failure}</p>
      </section>`;
    const rows = this.rows();
    return html`${(['people', 'groups'] as const)
      .filter(
        kind =>
          rows[kind].length || (!this.options.hideEmpty && this.lead(kind))
      )
      .map(kind => this.tableMarkup(kind, rows[kind], this.cut(kind, rows)))}`;
  }

  /**
   * What the server left out of a table. Asked kind by kind, it says so of
   * each. Asked both at once, it counts what it left out without saying of
   * which kind: the notice goes under the people, who are what crowds a
   * department, unless it listed groups alone.
   */
  private cut(
    kind: AttachedKind,
    rows: Record<AttachedKind, AttachedEntry[]>
  ): { truncated: boolean; more?: number } {
    const { members } = this.options;
    if (members.cut) return members.cut[kind] ?? { truncated: false };
    const notice: AttachedKind =
      rows.people.length || !rows.groups.length ? 'people' : 'groups';
    return kind === notice
      ? { truncated: members.truncated, more: members.more }
      : { truncated: false };
  }

  /**
   * One table under its heading, which counts it and carries its New … here
   * button.
   *
   * @param kind the table
   * @param rows its entries
   * @param cut what the server left out of it
   */
  private tableMarkup(
    kind: AttachedKind,
    rows: AttachedEntry[],
    cut: { truncated: boolean; more?: number }
  ): SafeHtml {
    const { translator, name, onCreate, partial } = this.options;
    const lead = this.lead(kind);
    const roles = COLUMNS[kind].filter(
      (role, index) =>
        index === 0 || !lead || this.attribute(lead, role) !== undefined
    );
    const { truncated } = cut;
    // Fifty listed of more is not fifty.
    const count = truncated ? `${rows.length}+` : rows.length;
    const create = onCreate?.[kind];
    // A table of groups says no group, as the people's table says no one.
    const empty = partial
      ? 'org.noneManaged'
      : kind === 'groups'
        ? 'org.noGroup'
        : 'org.nobody';
    // The heading names the table (#218): a reader moving by table hears
    // "People (1)", "Groups (1)", not "table" twice.
    const heading = `dc-attached-${kind}-${this.instance}`;
    return html`
      <section class="dc-card dc-attached" data-attached="${kind}">
        <header class="dc-attached-header">
          <h3 id="${heading}">${translator.t(
            kind === 'people' ? 'org.people' : 'org.groups',
            { count }
          )}</h3>
          ${
            kind === 'people' && this.options.onListEveryone
              ? html`<button type="button" class="dc-button" data-list-everyone>${translator.t(
                  'org.listEveryone',
                  { name }
                )}</button>`
              : ''
          }
          ${
            create
              ? html`<button type="button" class="dc-button" data-create-attached="${kind}">${translator.t(
                  kind === 'people' ? 'org.newUserHere' : 'org.newGroupHere'
                )}</button>`
              : ''
          }
        </header>
        ${
          rows.length === 0
            ? html`<p class="dc-muted">${translator.t(empty, {
                name,
              })}</p>`
            : dataTable({
                className: 'dc-attached-table',
                name: { labelledBy: heading },
                columns: [
                  ...roles.map(role => ({ heading: this.heading(lead, role) })),
                  ...(this.options.address
                    ? [{ heading: this.options.address.heading }]
                    : []),
                  ...(this.options.rowAction
                    ? [
                        {
                          heading: translator.t('detail.actions'),
                          hidden: true,
                        },
                      ]
                    : []),
                ],
                rows: rows.map(entry => this.rowMarkup(entry, roles)),
              })
        }
        ${truncated ? this.moreMarkup(cut.more) : ''}
      </section>`;
  }

  /** What a column is called: as the lead entity's schema labels it. */
  private heading(lead: EntityDescriptor | undefined, role: string): string {
    const name = lead && this.attribute(lead, role);
    if (!lead || !name) return '';
    return attributeLabel(
      name,
      lead.schema.attributes[name],
      this.options.translator.language
    );
  }

  /**
   * One entry. Its name leads to its card: a link Tab reaches and Enter
   * follows, as in the lists; the rest of the row stands in for it, for the
   * mouse. An entry no entity holds has no card to lead to.
   */
  private rowMarkup(entry: AttachedEntry, roles: string[]): SafeHtml {
    const entity = this.entityOf(entry);
    const href = entity ? EntityList.entryHref(entity, entry.label) : '';
    const name =
      (roles[0] === 'identifier' ? '' : entry.values?.[roles[0]]) ||
      entry.label;
    const cells = roles.map((role, index) => {
      const shown =
        index === 0 ? name : this.value(entity, role, entry.values?.[role]);
      const stored = entry.values?.[role];
      const state =
        entity && stored !== undefined
          ? accountState(entity, this.attribute(entity, role), stored)
          : undefined;
      const content =
        index === 0 && href
          ? html`<a class="dc-row-link" href="${href}">${shown}</a>`
          : stateMarkup(state, shown);
      return html`<td title="${shown}">${content}</td>`;
    });
    const address = this.options.address;
    if (address) cells.push(this.addressCell(entry, address));
    const action = this.options.rowAction;
    if (action)
      cells.push(
        html`<td class="dc-attached-action">${
          entity && action.offered(entry, entity)
            ? html`<button type="button" class="dc-button" data-row-action="${
                entry.dn
              }" aria-label="${action.named(name)}">${action.label}</button>`
            : ''
        }</td>`
      );
    return html`<tr${href ? html` data-href="${href}"` : ''}>${cells}</tr>`;
  }

  /**
   * Whom an entry waiting in transit is for, by the organization's path, and
   * the note left with it under it; anyone, said muted, when the hand-over
   * named no organization.
   */
  private addressCell(
    entry: AttachedEntry,
    address: NonNullable<AttachedOptions['address']>
  ): SafeHtml {
    const path = entry.transitTarget && address.pathOf(entry.transitTarget);
    return html`<td data-transit-for title="${path || address.anyone}">${
      path || html`<span class="dc-muted">${address.anyone}</span>`
    }${
      entry.transitNote
        ? html`<span class="dc-transit-note" data-transit-note>${
            entry.transitNote
          }</span>`
        : ''
    }</td>`;
  }

  /** A value as the lists show it: a pointer by the name of its target. */
  private value(
    entity: EntityDescriptor | undefined,
    role: string,
    value: string | undefined
  ): string {
    if (!entity || value === undefined) return '';
    const { language } = this.options.translator;
    const name = this.attribute(entity, role);
    const attr = name ? entity.schema.attributes[name] : undefined;
    return (
      (name && ownValueLabel(entity, name, value, language)) ||
      displayValue(attr, value, this.options.pointerLabel, language)
    );
  }

  /**
   * What the server left out, said where the table stops: a department
   * whose card lists fifty names otherwise reads as a department of fifty.
   */
  private moreMarkup(more: number | undefined): SafeHtml {
    const { translator } = this.options;
    return html`<p class="dc-muted" role="status">${
      more === undefined
        ? translator.t('detail.moreUncounted')
        : translator.t('detail.more', { count: more })
    }</p>`;
  }

  /**
   * Make the tables work: a row opens its card, a New … here button the
   * creation of an entry here.
   *
   * @param container element the tables were drawn in
   */
  bind(container: HTMLElement): void {
    for (const row of Array.from(
      container.querySelectorAll<HTMLElement>('[data-attached] tr[data-href]')
    ))
      row.addEventListener('click', event => {
        // The link follows itself, into this tab or, with Ctrl, a new one;
        // the button at the end of the row does what it says.
        if (
          (event.target as HTMLElement).closest(
            '.dc-row-link, [data-row-action]'
          )
        )
          return;
        // A name or an address selected to be copied is no click.
        if (window.getSelection?.()?.toString()) return;
        this.options.onOpen(row.dataset.href as string);
      });
    container
      .querySelector('[data-list-everyone]')
      ?.addEventListener('click', () => this.options.onListEveryone?.());
    for (const button of Array.from(
      container.querySelectorAll<HTMLElement>('[data-create-attached]')
    ))
      button.addEventListener('click', () =>
        this.options.onCreate?.[
          button.dataset.createAttached as AttachedKind
        ]?.()
      );
    for (const button of Array.from(
      container.querySelectorAll<HTMLElement>('[data-row-action]')
    ))
      button.addEventListener('click', () => {
        const entry = this.options.members.entries.find(
          item => item.dn === button.dataset.rowAction
        );
        const entity = entry && this.entityOf(entry);
        if (entry && entity) this.options.rowAction?.run(entry, entity);
      });
  }
}
