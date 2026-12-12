/**
 * The members of a group, as a table (#416).
 *
 * "Who receives all-staff?" is what a list's owner opens the card to
 * answer, and a column of identifiers answered it with names to look up one
 * by one. Each member is a row: the name (a nested group says _Group_), the
 * identifier, the address and the state, with the × to take it out of the
 * group. _Export members_ writes the same rows as a CSV file.
 *
 * The rows are the members the server listed for the reader, which for a
 * delegated group are the members of their own organizations: nothing is
 * hidden here that the card did not hide already. The table pages like the
 * lists (25, 50, 100 or 200 rows, the choice shared with them), once there
 * are more rows than the smallest page.
 *
 * @module twake-directory-manager/components/MembersTable
 */

import { writeCsv } from '../csv';
import type { Relations } from '../console/context';
import { rememberPageSize, storedPageSize } from '../console/settings';
import type { Translator } from '../i18n';
import { html, render, type SafeHtml } from '../shared/html';
import { stateMarkup } from '../format';
import { dataTable } from '../ui/table';
import { PAGE_SIZES } from './EntityList';

/** One member, as the card lists it. */
type Member = Relations['items'][number];

export interface MembersTableOptions {
  translator: Translator;
  /** The members, as the card lists them */
  items: Member[];
  /** The table's name, read but not shown */
  label: string;
  /** The group's DN, to give the page back after a × redraws the card */
  key?: string;
  /** The group's name, for the × of each row and the file's name */
  group: string;
  /** The address of a member's card, none for an entry no page shows */
  relationHref?(dn: string): string | undefined;
  /**
   * Say the members given, those not said yet: the page about to be shown,
   * or every member for the export
   */
  read(items: Member[]): Promise<void>;
  /** Make the ×s of the rows drawn work */
  bindRemove(container: HTMLElement): void;
  /** Open a card, given its address */
  onOpen(href: string): void;
}

/** The page a card is on, and the one a removal asks to be given back. */
let shown: { key: string; page: number } | undefined;
let kept: { key: string; page: number } | undefined;

export class MembersTable {
  private readonly options: MembersTableOptions;
  private page = 0;
  private pageSize = storedPageSize(PAGE_SIZES) ?? PAGE_SIZES[0];
  private root: HTMLElement | null = null;
  /** Ticket of the last page turn: an answer for an older one is dropped */
  private generation = 0;

  constructor(options: MembersTableOptions) {
    this.options = options;
    // A removal redraws the card: it comes back on the page it was left on,
    // or the last one when the removal emptied it.
    if (options.key !== undefined && kept?.key === options.key) {
      const last = Math.max(
        0,
        Math.ceil(options.items.length / this.pageSize) - 1
      );
      this.page = Math.min(kept.page, last);
    }
    kept = undefined;
    this.remember();
  }

  /**
   * Ask the next card of this group to open on the page now shown: said by
   * a removal, which redraws the card.
   */
  static keepPage(): void {
    kept = shown;
  }

  private remember(): void {
    shown =
      this.options.key === undefined
        ? undefined
        : { key: this.options.key, page: this.page };
  }

  /**
   * The members the card says when it opens: the first page, whose size is
   * the one the lists remember. The others are read as their page is shown.
   *
   * @param items every member
   * @param key the group's DN, to find the page a removal left
   * @returns the first page's members
   */
  static firstPage(items: Member[], key?: string): Member[] {
    const size = storedPageSize(PAGE_SIZES) ?? PAGE_SIZES[0];
    // A removal's page is for the card that follows it, of that group only.
    if (kept && kept.key !== key) kept = undefined;
    const from =
      key !== undefined && kept?.key === key
        ? Math.min(kept.page, Math.max(0, Math.ceil(items.length / size) - 1)) *
          size
        : 0;
    return items.slice(from, from + size);
  }

  /** The table and its pager, in the box that is drawn again on a page turn. */
  markup(): SafeHtml {
    return html`<div data-members>${this.tableMarkup()}</div>`;
  }

  private tableMarkup(): SafeHtml {
    const { items, translator, label } = this.options;
    const from = this.page * this.pageSize;
    const shown = items.slice(from, from + this.pageSize);
    const removable = shown.some(item => item.removable);
    return html`${dataTable({
      className: 'dc-members-table',
      name: label,
      columns: [
        { heading: translator.t('members.name') },
        { heading: translator.t('members.identifier') },
        { heading: translator.t('members.email') },
        { heading: translator.t('members.status') },
        ...(removable
          ? [{ heading: translator.t('detail.actions'), hidden: true }]
          : []),
      ],
      rows: shown.map(item => this.rowMarkup(item, removable)),
    })}${items.length > PAGE_SIZES[0] ? this.footerMarkup(from, shown.length) : ''}`;
  }

  /**
   * One member. Its identifier leads to its card, as the card's links
   * always did; the rest of the row stands in for it, for the mouse.
   */
  private rowMarkup(item: Member, removable: boolean): SafeHtml {
    const { translator, group } = this.options;
    const member = item.member;
    const href = this.options.relationHref?.(item.id);
    const name = member?.name || item.label;
    return html`<tr${href ? html` data-href="${href}"` : ''}>
      <td title="${name}">${name}${
        member?.kind === 'group'
          ? html` <span class="dc-tag" data-member-kind="group">${translator.t(
              'members.kindGroup'
            )}</span>`
          : ''
      }</td>
      <td title="${item.id}" data-member-id>${
        href
          ? html`<a href="${href}" class="dc-link" data-relation="${
              item.id
            }">${item.label}</a>`
          : html`<span class="dc-value" data-relation="${item.id}">${
              item.label
            }</span>`
      }</td>
      <td title="${member?.email ?? ''}">${member?.email ?? ''}</td>
      <td title="${member?.status ?? ''}">${stateMarkup(
        member?.state,
        member?.status ?? ''
      )}</td>
      ${
        removable
          ? html`<td class="dc-members-action">${
              item.removable
                ? html`<button type="button" class="dc-relation-remove" data-leave="${
                    item.id
                  }" aria-label="${translator.t('members.remove', {
                    member: item.label,
                    group,
                  })}">×</button>`
                : ''
            }</td>`
          : ''
      }
    </tr>`;
  }

  /** The lists' footer: the page size, what is shown, and the pager. */
  private footerMarkup(from: number, shown: number): SafeHtml {
    const { translator, items } = this.options;
    const pages = Math.ceil(items.length / this.pageSize);
    return html`
      <div class="dc-list-footer">
        <label class="dc-page-size">
          <span>${translator.t('list.perPage')}</span>
          <select class="dc-input" data-members-size>
            ${PAGE_SIZES.map(
              size =>
                html`<option value="${size}"${size === this.pageSize ? ' selected' : ''}>${size}</option>`
            )}
          </select>
        </label>
        <span class="dc-count" tabindex="-1">${translator.t('list.count', {
          from: from + 1,
          to: from + shown,
          total: items.length,
        })}</span>
        <div class="dc-pager">
          <button type="button" class="dc-button" data-members-page="-1" ${
            this.page === 0 ? 'disabled' : ''
          }>${translator.t('list.previous')}</button>
          <button type="button" class="dc-button" data-members-page="1" ${
            this.page >= pages - 1 ? 'disabled' : ''
          }>${translator.t('list.next')}</button>
        </div>
      </div>`;
  }

  /**
   * Make the table work: a row opens its card, the pager turns the page.
   *
   * @param container element the card was drawn in
   */
  bind(container: HTMLElement): void {
    this.root = container.querySelector<HTMLElement>('[data-members]');
    const root = this.root;
    if (!root) return;
    for (const row of Array.from(
      root.querySelectorAll<HTMLElement>('tr[data-href]')
    ))
      row.addEventListener('click', event => {
        // The link follows itself; the × does what it says.
        if ((event.target as HTMLElement).closest('.dc-link, [data-leave]'))
          return;
        // A name or an address selected to be copied is no click.
        if (window.getSelection?.()?.toString()) return;
        this.options.onOpen(row.dataset.href as string);
      });
    root
      .querySelector<HTMLSelectElement>('[data-members-size]')
      ?.addEventListener('change', event => {
        this.pageSize = Number((event.target as HTMLSelectElement).value);
        this.page = 0;
        rememberPageSize(this.pageSize);
        this.turn('[data-members-size]');
      });
    for (const button of Array.from(
      root.querySelectorAll<HTMLElement>('[data-members-page]')
    ))
      button.addEventListener('click', () => {
        this.page += Number(button.dataset.membersPage);
        // The button that was clicked may be disabled now, at the end.
        this.turn(`[data-members-page="${button.dataset.membersPage}"]`);
      });
    this.options.bindRemove(root);
  }

  /** Say the members of the page now shown, then draw it. */
  private turn(focus: string): void {
    this.remember();
    // Next then Previous before the first answers: only the last turn draws.
    const generation = ++this.generation;
    const from = this.page * this.pageSize;
    this.options
      .read(this.options.items.slice(from, from + this.pageSize))
      .catch(() => undefined)
      .then(() => {
        if (generation === this.generation) this.draw(focus);
      })
      .catch(() => undefined);
  }

  /**
   * Draw the page now shown, and give the focus back to the control that
   * turned it, or to the other pager button when that one has no page left.
   */
  private draw(focus: string): void {
    const root = this.root;
    if (!root) return;
    render(root, this.tableMarkup());
    this.bind(root.parentElement as HTMLElement);
    const control = root.querySelector<HTMLElement>(focus);
    const other = root.querySelector<HTMLElement>(
      '[data-members-page]:not([disabled])'
    );
    (control && !control.hasAttribute('disabled') ? control : other)?.focus();
  }

  /**
   * Hand the rows to the browser as a CSV file, written as the lists' is:
   * every member, the ones not shown yet read first.
   */
  async exportCsv(): Promise<void> {
    const { translator, items, group } = this.options;
    await this.options.read(items).catch(() => undefined);
    const rows = items.map(item => [
      item.label,
      item.member?.name ?? '',
      item.member?.email ?? '',
      translator.t(
        item.member?.kind === 'group'
          ? 'members.kindGroup'
          : 'members.kindAccount'
      ),
    ]);
    const blob = new Blob(
      [
        writeCsv([
          [
            translator.t('members.identifier'),
            translator.t('members.fullName'),
            translator.t('members.email'),
            translator.t('members.kind'),
          ],
          ...rows,
        ]),
      ],
      { type: 'text/csv;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${group.replace(/[\\/:*?"<>|\s]+/g, '-')}-members.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
