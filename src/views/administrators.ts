/**
 * The Administrators page (#413): who holds a role on which organization,
 * over the whole tree the caller reads, each role covering the
 * organizations below the one naming it. Offered to whoever holds a branch
 * — an administrator, a helpdesk, a reader — each seeing what the server
 * lets them read, in one request (`GET /authz/delegations`), and the holders'
 * names and states. The groups delegating the management of their members
 * come in the same answer, and are listed under it.
 *
 * @module twake-directory-manager/views/administrators
 */

import {
  DELEGATIONS_LIMIT,
  groupsCut,
  organizationsCut,
  ROLES,
  type DelegatedOrganization,
  type Delegations,
  type Role,
} from '../api/delegations';
import { nextSort, type ListSort } from '../components/listSort';
import type { ConsoleContext } from '../console/context';
import {
  holderMarkup,
  holderOf,
  readHolders,
  roleLabel,
  type Holder,
} from '../console/holders';
import { writeCsv } from '../csv';
import {
  comparableDn,
  dnPath,
  parentDn,
  readFailure,
  rdnValue,
} from '../format';
import { downloadCsv, exportFileName } from '../listExport';
import { html, render, type SafeHtml } from '../shared/html';
import { searchBox } from '../ui/search';
import { dataTable } from '../ui/table';

/** One role held on one organization. */
export interface AdministratorRow {
  holder: Holder;
  /** The organization naming the role, by path */
  organization: string;
  /** The role it names */
  named: Role;
  /**
   * The strongest role the holder has there, this organization's or one
   * held above it: what the server rules
   */
  role: Role;
}

/** The columns, in order: what each sorts by. */
const COLUMNS = ['name', 'role', 'organization', 'state'] as const;
type Column = (typeof COLUMNS)[number];

/**
 * The rows of the page: one per role an organization names, the
 * organizations by path, their roles strongest first.
 *
 * @param answer what the server answered
 * @param holders the holders, named
 * @param path an organization's path
 * @returns the rows
 */
export function administratorRows(
  answer: Delegations,
  holders: Map<string, Holder>,
  path: (organization: DelegatedOrganization) => string
): AdministratorRow[] {
  // Each organization's holders by their rank there, strongest first, every
  // DN normalized once; a role held above is found walking up the parents.
  const ranks = new Map<string, Map<string, number>>();
  for (const organization of answer.organizations) {
    const held = new Map<string, number>();
    ROLES.forEach((role, rank) => {
      for (const dn of organization[role]) {
        const key = comparableDn(dn);
        if (!held.has(key)) held.set(key, rank);
      }
    });
    ranks.set(comparableDn(organization.dn), held);
  }
  const strongest = (organization: string, holder: string): number => {
    let best: number = ROLES.length;
    for (let at: string | undefined = organization; at; at = parentDn(at))
      best = Math.min(best, ranks.get(at)?.get(holder) ?? ROLES.length);
    return best;
  };
  const rows: AdministratorRow[] = [];
  for (const organization of answer.organizations) {
    const at = comparableDn(organization.dn);
    for (const named of ROLES)
      for (const dn of organization[named])
        rows.push({
          holder: holderOf(holders, dn),
          organization: path(organization),
          named,
          role: ROLES[strongest(at, comparableDn(dn))] ?? named,
        });
  }
  return rows;
}

/**
 * The rows sorted: by organization until a heading is clicked, then by that
 * column, ascending and descending on a second click; texts compared without
 * regard to case or accents, equal ones by organization, role and name.
 */
export function sortAdministrators(
  rows: AdministratorRow[],
  sort: ListSort | undefined,
  language: string
): AdministratorRow[] {
  const collator = new Intl.Collator(language, {
    sensitivity: 'base',
    numeric: true,
  });
  const key = (row: AdministratorRow, column: Column): string | number =>
    column === 'name'
      ? row.holder.name
      : column === 'role'
        ? ROLES.indexOf(row.role)
        : column === 'state'
          ? row.holder.status
          : row.organization;
  const compare = (
    a: AdministratorRow,
    b: AdministratorRow,
    c: Column
  ): number => {
    const x = key(a, c);
    const y = key(b, c);
    return typeof x === 'number' && typeof y === 'number'
      ? x - y
      : collator.compare(String(x), String(y));
  };
  const column = (sort?.column ?? 'organization') as Column;
  const direction = sort?.descending ? -1 : 1;
  return [...rows].sort(
    (a, b) =>
      direction * compare(a, b, column) ||
      compare(a, b, 'organization') ||
      compare(a, b, 'role') ||
      compare(a, b, 'name')
  );
}

/**
 * The page of `#/administrators`, drawn for a caller holding a branch on a
 * server naming role holders. It holds the rows read, its filter and its
 * order while it is shown, and nothing between two drawings.
 */
export class AdministratorsView {
  private rows: AdministratorRow[] = [];
  private sort: ListSort | undefined;
  private text = '';
  private role: Role | '' = '';

  /** @param ctx the console, as a view sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Draw who holds a role on which organization.
   *
   * @param main the console's main area
   * @param generation the ticket of the page, checked after each `await`
   */
  async render(main: HTMLElement, generation: number): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    ctx.titlePage(t('nav.administrators'));
    render(
      main,
      html`
      <section class="dc-view">
        <header class="dc-view-header">
          <h1 id="dc-administrators-title">${t('nav.administrators')}</h1>
        </header>
        <p class="dc-view-notice">${t('administrators.intro')}</p>
        <div data-list><p class="dc-empty">${t('app.loading')}</p></div>
        <div data-delegated-groups></div>
      </section>`
    );
    const holder = main.querySelector<HTMLElement>(
      '[data-list]'
    ) as HTMLElement;
    let answer: Delegations;
    try {
      answer = await ctx.api.delegations();
    } catch (err) {
      if (!ctx.current(generation)) return;
      const failure = readFailure(err, ctx.translator());
      render(
        holder,
        html`<p class="dc-empty${
          failure.refused ? '' : ' dc-error-block'
        }">${failure.message}</p>`
      );
      return;
    }
    if (!ctx.current(generation)) return;
    const named = await readHolders(
      ctx,
      answer.organizations.flatMap(organization =>
        ROLES.flatMap(role => organization[role])
      )
    );
    if (!ctx.current(generation)) return;
    const path = (organization: { dn: string; path?: string }): string =>
      organization.path ||
      dnPath(
        organization.dn,
        ctx.api.organizationRoot,
        ctx.api.organizationPathSeparator
      );
    this.rows = administratorRows(answer, named.holders, path);
    this.drawGroups(
      main.querySelector<HTMLElement>('[data-delegated-groups]') as HTMLElement,
      answer,
      path
    );
    if (this.rows.length === 0) {
      render(
        holder,
        html`<p class="dc-empty">${t('administrators.empty')}</p>`
      );
      return;
    }
    render(
      holder,
      html`<div class="dc-list-toolbar">
        <div class="dc-list-filters">
          ${searchBox({
            data: 'filter',
            name: t('administrators.filter'),
            placeholder: t('administrators.filter'),
            value: this.text,
          })}
          <label class="dc-filter">
            <span>${t('administrators.column.role')}</span>
            <select class="dc-input" data-filter-role
              aria-label="${t('administrators.column.role')}">
              <option value="">${t('list.filterAll')}</option>
              ${ROLES.map(
                role =>
                  html`<option value="${role}">${roleLabel(t, role)}</option>`
              )}
            </select>
          </label>
        </div>
        <button type="button" class="dc-button" data-export-administrators></button>
      </div>
      <div data-table></div>
      ${
        organizationsCut(answer, DELEGATIONS_LIMIT)
          ? html`<p class="dc-muted">${t('administrators.truncated', {
              count: DELEGATIONS_LIMIT,
            })}</p>`
          : ''
      }
      ${named.failed ? html`<p class="dc-muted">${t('who.unread')}</p>` : ''}`
    );
    holder
      .querySelector<HTMLInputElement>('[data-filter]')
      ?.addEventListener('input', event => {
        this.text = (event.target as HTMLInputElement).value;
        this.draw(holder);
      });
    holder
      .querySelector<HTMLSelectElement>('[data-filter-role]')
      ?.addEventListener('change', event => {
        this.role = (event.target as HTMLSelectElement).value as Role | '';
        this.draw(holder);
      });
    holder
      .querySelector('[data-export-administrators]')
      ?.addEventListener('click', () => this.export());
    this.draw(holder);
  }

  /** The rows the filter keeps, in the order chosen. */
  private shown(): AdministratorRow[] {
    const words = this.text.trim().toLowerCase();
    return sortAdministrators(
      this.rows.filter(
        row =>
          (!this.role || row.role === this.role) &&
          (!words ||
            [row.holder.name, row.holder.id, row.holder.email, row.organization]
              .join('\n')
              .toLowerCase()
              .includes(words))
      ),
      this.sort,
      this.ctx.translator().language
    );
  }

  /** What a row says of its role: the role ruled, and the one named when weaker. */
  private roleText(row: AdministratorRow): string {
    const t = this.ctx.t;
    return row.role === row.named
      ? roleLabel(t, row.role)
      : t('administrators.through', {
          role: roleLabel(t, row.role),
          named: roleLabel(t, row.named),
        });
  }

  /** Draw the table, and the count on the export. */
  private draw(holder: HTMLElement): void {
    const t = this.ctx.t;
    const rows = this.shown();
    const exporter = holder.querySelector('[data-export-administrators]');
    if (exporter)
      exporter.textContent = t('administrators.export', { count: rows.length });
    const table = holder.querySelector<HTMLElement>('[data-table]');
    if (!table) return;
    const { column, descending } = this.sort ?? { column: 'organization' };
    const heading = (
      name: Column
    ): { heading: SafeHtml; sort?: 'ascending' | 'descending' } => ({
      sort:
        column !== name ? undefined : descending ? 'descending' : 'ascending',
      heading: html`<button type="button" class="dc-sort" data-sort="${name}">${t(
        `administrators.column.${name}`
      )}</button>`,
    });
    render(
      table,
      rows.length
        ? dataTable({
            className: 'dc-administrators-table',
            name: { labelledBy: 'dc-administrators-title' },
            columns: COLUMNS.map(heading),
            rows: rows.map(
              row => html`<tr data-administrator="${row.holder.dn}">
                <td>${holderMarkup(t, row.holder)}${
                  row.holder.email
                    ? html`<div class="dc-muted">${row.holder.email}</div>`
                    : ''
                }</td>
                <td>${this.roleText(row)}</td>
                <td>${row.organization}</td>
                <td>${row.holder.status || '—'}</td>
              </tr>`
            ),
          })
        : html`<p class="dc-empty">${t('administrators.noMatch')}</p>`
    );
    for (const button of Array.from(
      table.querySelectorAll<HTMLElement>('[data-sort]')
    ))
      button.addEventListener('click', () => {
        this.sort = nextSort(
          this.sort,
          button.dataset.sort as string,
          'organization'
        );
        this.draw(holder);
        table
          .querySelector<HTMLElement>(`[data-sort="${button.dataset.sort}"]`)
          ?.focus();
      });
  }

  /** The rows shown, as a CSV file, its headings in the interface's language. */
  private export(): void {
    const t = this.ctx.t;
    const rows = this.shown();
    downloadCsv(
      exportFileName(t('nav.administrators'), new Date()),
      writeCsv([
        [
          t('administrators.column.name'),
          t('administrators.column.id'),
          t('administrators.column.email'),
          t('administrators.column.role'),
          t('administrators.column.organization'),
          t('administrators.column.state'),
        ],
        ...rows.map(row => [
          row.holder.name,
          row.holder.id,
          row.holder.email,
          this.roleText(row),
          row.organization,
          row.holder.status,
        ]),
      ])
    );
  }

  /**
   * The groups whose members the administrators of other organizations
   * manage, each of their own organizations, as the same answer names them.
   */
  private drawGroups(
    holder: HTMLElement,
    answer: Delegations,
    path: (organization: { dn: string; path?: string }) => string
  ): void {
    const t = this.ctx.t;
    if (!answer.groups.length) return;
    const known = new Map(
      answer.organizations.map(organization => [
        comparableDn(organization.dn),
        organization,
      ])
    );
    render(
      holder,
      html`<h2 id="dc-delegated-groups-title">${t('administrators.groups')}</h2>
      <p class="dc-muted">${t('administrators.groupsIntro')}</p>
      ${dataTable({
        className: 'dc-delegated-groups-table',
        name: { labelledBy: 'dc-delegated-groups-title' },
        columns: [
          { heading: t('administrators.column.group') },
          { heading: t('administrators.column.delegatedTo') },
        ],
        rows: answer.groups.map(group => {
          const href = this.ctx.relationHref(group.dn, true);
          const name = rdnValue(group.dn);
          return html`<tr data-delegated-group="${group.dn}">
            <td>${href ? html`<a href="${href}">${name}</a>` : name}</td>
            <td>${group.organizations
              .map(dn => path(known.get(comparableDn(dn)) ?? { dn }))
              .join(', ')}</td>
          </tr>`;
        }),
      })}${
        groupsCut(answer, DELEGATIONS_LIMIT)
          ? html`<p class="dc-muted">${t('administrators.groupsTruncated', {
              count: DELEGATIONS_LIMIT,
            })}</p>`
          : ''
      }`
    );
  }
}
