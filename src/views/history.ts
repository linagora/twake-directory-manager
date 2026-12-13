/**
 * The History page (#419): the changes made to the directory, newest first,
 * as ldap-rest's audit records them, narrowed by dates, author, kind of
 * change, kind of entry and organization, and exported as a CSV file. The
 * server shows each caller the records of the branches they read; the page
 * shows what it gets.
 *
 * @module twake-directory-manager/views/history
 */

import type {
  AuditFilters,
  AuditOperation,
  AuditPage,
  AuditRecord,
  AuditType,
} from '../api/audit';
import { historyCsv, historyItems } from '../components/HistoryList';
import type { ConsoleContext } from '../console/context';
import { historyNaming } from '../console/history';
import { downloadCsv } from '../csv';
import { readFailure } from '../format';
import { exportFileName } from '../listExport';
import { background } from '../shared/background';
import { append, html, render } from '../shared/html';

/** The records the page reads at a time. */
export const HISTORY_PAGE = 50;

/** The most records a CSV file holds. */
export const HISTORY_EXPORT_LIMIT = 5000;

const OPERATIONS: AuditOperation[] = [
  'created',
  'changed',
  'moved',
  'deleted',
  'restored',
  'purged',
];
const TYPES: AuditType[] = ['account', 'group', 'organization'];

/**
 * A day typed in a date field as an instant: its start, or its end for the
 * upper bound, in the reader's time zone.
 *
 * @param value `YYYY-MM-DD`, as a date field gives it
 * @param end whether the whole day is taken
 */
export function dayBound(value: string, end: boolean): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number);
  const next = new Date(year, month - 1, day + (end ? 1 : 0)).getTime();
  return new Date(next - (end ? 1 : 0)).toISOString();
}

/**
 * The page of `#/history`, drawn for a caller placed somewhere on a server
 * that serves the History. It holds the records read since the filters were
 * last applied.
 */
export class HistoryView {
  private filters: AuditFilters = {};
  private records: AuditRecord[] = [];
  private cursor?: string;
  private generation = 0;
  /** An export under way: a second click waits for it to end */
  private exporting = false;

  /** @param ctx the console, as a view sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Draw the page, then its first records.
   *
   * @param main the console's main area
   * @param generation the ticket of the page, checked after each `await`
   */
  async render(main: HTMLElement, generation: number): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    this.generation = generation;
    ctx.titlePage(t('nav.history'));
    const any = t('list.filterAll');
    render(
      main,
      html`
      <section class="dc-view">
        <header class="dc-view-header">
          <h1 id="dc-history-title">${t('nav.history')}</h1>
          <button type="button" class="dc-button" data-history-export>${t(
            'history.export'
          )}</button>
        </header>
        <p class="dc-view-notice">${t('history.intro', {
          count: ctx.api.audit.retentionDays,
        })}</p>
        <form class="dc-list-filters" data-history-filters
          aria-label="${t('history.filters')}">
          <label class="dc-filter">
            <span>${t('history.filter.from')}</span>
            <input type="date" class="dc-input" name="from"
              aria-label="${t('history.filter.from')}" />
          </label>
          <label class="dc-filter">
            <span>${t('history.filter.to')}</span>
            <input type="date" class="dc-input" name="to"
              aria-label="${t('history.filter.to')}" />
          </label>
          <label class="dc-filter">
            <span>${t('history.filter.actor')}</span>
            <input type="text" class="dc-input" name="actor" autocomplete="off"
              aria-label="${t('history.filter.actor')}"
              placeholder="${t('history.filter.actorHint')}" />
          </label>
          <label class="dc-filter">
            <span>${t('history.filter.operation')}</span>
            <select class="dc-input" name="operation"
              aria-label="${t('history.filter.operation')}">
              <option value="">${any}</option>
              ${OPERATIONS.map(
                value =>
                  html`<option value="${value}">${t(
                    `history.operation.${value}`
                  )}</option>`
              )}
            </select>
          </label>
          <label class="dc-filter">
            <span>${t('history.filter.type')}</span>
            <select class="dc-input" name="type"
              aria-label="${t('history.filter.type')}">
              <option value="">${any}</option>
              ${TYPES.map(
                value =>
                  html`<option value="${value}">${t(
                    `history.type.${value}`
                  )}</option>`
              )}
            </select>
          </label>
          <label class="dc-filter" data-history-org hidden>
            <span>${t('history.filter.organization')}</span>
            <select class="dc-input" name="org"
              aria-label="${t('history.filter.organization')}">
              <option value="">${any}</option>
            </select>
          </label>
          <button type="submit" class="dc-button dc-button-primary">${t(
            'history.filter.apply'
          )}</button>
          <button type="reset" class="dc-button">${t(
            'list.clearFilters'
          )}</button>
        </form>
        <p class="dc-muted" data-history-notice hidden></p>
        <div data-list><p class="dc-empty">${t('app.loading')}</p></div>
      </section>`
    );
    const form = main.querySelector<HTMLFormElement>(
      '[data-history-filters]'
    ) as HTMLFormElement;
    form.addEventListener('submit', event => {
      event.preventDefault();
      this.filters = this.read(form);
      background(() => this.first(main), 'readHistory', ctx.report);
    });
    // The browser empties the fields; the filters go at once.
    form.addEventListener('reset', () => {
      this.filters = {};
      background(() => this.first(main), 'readHistory', ctx.report);
    });
    main
      .querySelector('[data-history-export]')
      ?.addEventListener('click', () =>
        background(() => this.export(main), 'exportHistory', ctx.report)
      );
    background(() => this.organizations(main), 'readHistory', ctx.report);
    await this.first(main);
  }

  /** The filters the form holds. */
  private read(form: HTMLFormElement): AuditFilters {
    const value = (name: string): string =>
      form
        .querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)
        ?.value.trim() ?? '';
    return {
      from: dayBound(value('from'), false),
      to: dayBound(value('to'), true),
      actor: value('actor') || undefined,
      operation: (value('operation') || undefined) as AuditOperation,
      type: (value('type') || undefined) as AuditType,
      org: value('org') || undefined,
    };
  }

  /**
   * Offer the organizations the caller reads, once read: the filter waits
   * hidden until then, and stays so when none is found.
   */
  private async organizations(main: HTMLElement): Promise<void> {
    const generation = this.generation;
    const found = await this.ctx.api
      .organizationOptions()
      .catch(() => [] as { dn: string; label: string }[]);
    if (!this.ctx.current(generation) || found.length === 0) return;
    const label = main.querySelector<HTMLElement>('[data-history-org]');
    const select = label?.querySelector('select');
    if (!label || !select) return;
    append(
      select,
      html`${found.map(
        option => html`<option value="${option.dn}">${option.label}</option>`
      )}`
    );
    label.hidden = false;
  }

  /** Read the first page under the filters, in place of what is shown. */
  private async first(main: HTMLElement): Promise<void> {
    this.records = [];
    this.cursor = undefined;
    const notice = main.querySelector<HTMLElement>('[data-history-notice]');
    if (notice) notice.hidden = true;
    const holder = main.querySelector<HTMLElement>('[data-list]');
    if (holder)
      render(
        holder,
        html`<p class="dc-empty">${this.ctx.t('app.loading')}</p>`
      );
    await this.more(main);
  }

  /** Read the next page, and draw every record read. */
  private async more(main: HTMLElement): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const generation = this.generation;
    const filters = this.filters;
    const holder = main.querySelector<HTMLElement>('[data-list]');
    if (!holder) return;
    let page: AuditPage;
    try {
      page = await ctx.api.audit.page(filters, HISTORY_PAGE, this.cursor);
    } catch (err) {
      if (!ctx.current(generation) || filters !== this.filters) return;
      const failure = readFailure(err, ctx.translator());
      render(
        holder,
        html`<p class="dc-empty${
          failure.refused ? '' : ' dc-error-block'
        }">${failure.message}</p>`
      );
      return;
    }
    // Left for another page, or filtered again meanwhile: that answer counts.
    if (!ctx.current(generation) || filters !== this.filters) return;
    this.records.push(...page.records);
    this.cursor = page.cursor;
    if (this.records.length === 0) {
      const filtered = Object.values(filters).some(Boolean);
      render(
        holder,
        html`<p class="dc-empty">${t(
          filtered ? 'history.emptyFiltered' : 'history.empty'
        )}</p>`
      );
      return;
    }
    render(
      holder,
      html`<ol class="dc-history-list" aria-labelledby="dc-history-title">${historyItems(
        this.records,
        historyNaming(ctx),
        true
      )}</ol>${
        this.cursor
          ? html`<button type="button" class="dc-button" data-history-more>${t(
              'history.more'
            )}</button>`
          : ''
      }`
    );
    const button = holder.querySelector<HTMLButtonElement>(
      '[data-history-more]'
    );
    button?.addEventListener('click', () => {
      button.disabled = true;
      background(() => this.more(main), 'readHistory', ctx.report);
    });
  }

  /**
   * Save the records the filters keep as a CSV file, up to
   * {@link HISTORY_EXPORT_LIMIT}, saying so on the page when more were left
   * out.
   */
  private async export(main: HTMLElement): Promise<void> {
    if (this.exporting) return;
    const { ctx } = this;
    const t = ctx.t;
    this.exporting = true;
    let read: { records: AuditRecord[]; capped: boolean };
    try {
      read = await ctx.api.audit.collect(this.filters, HISTORY_EXPORT_LIMIT);
    } catch (err) {
      ctx.toast(readFailure(err, ctx.translator()).message, true);
      return;
    } finally {
      this.exporting = false;
    }
    downloadCsv(
      exportFileName(t('history.fileName'), new Date()),
      historyCsv(read.records, historyNaming(ctx))
    );
    const notice = main.querySelector<HTMLElement>('[data-history-notice]');
    if (notice) {
      notice.textContent = read.capped
        ? t('history.exportCapped', { count: HISTORY_EXPORT_LIMIT })
        : '';
      notice.hidden = !read.capped;
    }
    ctx.toast(t('history.exported', { count: read.records.length }));
  }
}
