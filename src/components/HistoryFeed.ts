/**
 * The records of the History (#419) as a list read page after page: the
 * History page's, and the folded section at the foot of a card.
 *
 * _Show more_ adds the next records under those shown and brings the focus
 * to the first of them, where a reader using the keyboard goes on; a read
 * that fails says why under the list, which stays, and the button stays to
 * try again.
 *
 * @module twake-directory-manager/components/HistoryFeed
 */

import type { AuditPage } from '../api/audit';
import { background, type Reporter } from '../shared/background';
import { append, html, render, type SafeHtml } from '../shared/html';
import { type HistoryNaming, historyItems } from './HistoryList';

/** The records a card reads at a time. */
export const CARD_PAGE = 20;

export interface HistoryFeedOptions {
  naming: HistoryNaming;
  /** A page of records, from where the last one ended */
  load(cursor?: string): Promise<AuditPage>;
  /** Why a read failed, in words, and whether it was a refusal */
  failure(err: unknown): { message: string; refused?: boolean };
  /** What is said when there is no record, told before a read */
  empty: string;
  /** What the list is called */
  label: string;
  /** Whether each record names its entry: not on the entry's own card */
  withEntry: boolean;
  /** Whether the answer is still wanted: the page may have been left */
  current?(): boolean;
  report?: Reporter;
}

/** A list of records, read page after page into the element it is given. */
export class HistoryFeed {
  private holder?: HTMLElement;
  private cursor?: string;
  /** The read under way: an answer to an older one is dropped */
  private ticket = 0;

  /** What is said when there is no record */
  empty: string;

  constructor(private readonly options: HistoryFeedOptions) {
    this.empty = options.empty;
  }

  /**
   * Read the first page, in place of what the element showed.
   *
   * @param holder where the list goes
   * @returns whether it was read: a failed read may be tried again
   */
  async start(holder: HTMLElement): Promise<boolean> {
    const { options } = this;
    const t = options.naming.translator.t.bind(options.naming.translator);
    const ticket = ++this.ticket;
    this.holder = holder;
    this.cursor = undefined;
    render(holder, html`<p class="dc-empty">${t('app.loading')}</p>`);
    let page: AuditPage;
    try {
      page = await options.load();
    } catch (err) {
      if (!this.wanted(ticket)) return false;
      const failure = options.failure(err);
      render(
        holder,
        html`<p class="dc-empty${
          failure.refused ? '' : ' dc-error-block'
        }">${failure.message}</p>`
      );
      return false;
    }
    if (!this.wanted(ticket)) return true;
    if (page.records.length === 0) {
      render(holder, html`<p class="dc-empty">${this.empty}</p>`);
      return true;
    }
    render(
      holder,
      html`<ol class="dc-history-list" aria-label="${options.label}">${historyItems(
        page.records,
        options.naming,
        options.withEntry
      )}</ol><p class="dc-error-block" role="alert" data-history-failure hidden></p>`
    );
    this.cursor = page.cursor;
    this.offerMore();
    return true;
  }

  /** Whether the answer of this read is still the one wanted. */
  private wanted(ticket: number): boolean {
    return ticket === this.ticket && (this.options.current?.() ?? true);
  }

  /** _Show more_ under the list while the server has more, none after. */
  private offerMore(): void {
    const holder = this.holder;
    if (!holder) return;
    const button = holder.querySelector<HTMLButtonElement>(
      '[data-history-more]'
    );
    if (!this.cursor) {
      button?.remove();
      return;
    }
    if (button) return;
    append(
      holder,
      html`<button type="button" class="dc-button" data-history-more>${this.options.naming.translator.t(
        'history.more'
      )}</button>`
    );
    const added = holder.querySelector<HTMLButtonElement>(
      '[data-history-more]'
    );
    added?.addEventListener('click', () => {
      if (added.disabled) return;
      background(() => this.more(added), 'readHistory', this.options.report);
    });
  }

  /** Read the next page, and add it under the records shown. */
  private async more(button: HTMLButtonElement): Promise<void> {
    const holder = this.holder;
    const list = holder?.querySelector<HTMLElement>('.dc-history-list');
    const said = holder?.querySelector<HTMLElement>('[data-history-failure]');
    if (!holder || !list || !said) return;
    const ticket = this.ticket;
    // A button disabled drops the focus it held: given back once it is not
    const focused = document.activeElement === button;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    said.hidden = true;
    let page: AuditPage;
    try {
      page = await this.options.load(this.cursor);
    } catch (err) {
      if (!this.wanted(ticket)) return;
      said.textContent = this.options.failure(err).message;
      said.hidden = false;
      button.disabled = false;
      button.removeAttribute('aria-busy');
      if (focused) button.focus();
      return;
    }
    if (!this.wanted(ticket)) return;
    const shown = list.children.length;
    append(
      list,
      historyItems(page.records, this.options.naming, this.options.withEntry)
    );
    button.disabled = false;
    button.removeAttribute('aria-busy');
    this.cursor = page.cursor;
    this.offerMore();
    // The focus goes to the first record added, the button it was on being
    // gone or behind them
    const first = list.children[shown] as HTMLElement | undefined;
    if (!focused) return;
    if (first) first.focus();
    else if (this.cursor) button.focus();
  }
}

export interface HistorySectionOptions {
  naming: HistoryNaming;
  /** A page of the entry's records, from where the last one ended */
  load(cursor?: string): Promise<AuditPage>;
  /** Why a read failed, in words */
  failure(err: unknown): { message: string; refused?: boolean };
  report?: Reporter;
}

/**
 * The History of an entry, on its card: folded, read once it is opened,
 * newest first, _Show more_ reading the next records. A read that failed
 * is tried again when the section is opened again.
 */
export class HistorySection {
  private readonly feed: HistoryFeed;
  /** Read, or being read: opening it again reads nothing */
  private read = false;

  constructor(private readonly options: HistorySectionOptions) {
    const t = options.naming.translator.t.bind(options.naming.translator);
    this.feed = new HistoryFeed({
      ...options,
      empty: t('history.none'),
      label: t('history.title'),
      withEntry: false,
    });
  }

  /** The folded section. */
  markup(): SafeHtml {
    const t = this.options.naming.translator.t.bind(
      this.options.naming.translator
    );
    return html`
      <section class="dc-card dc-history-card">
        <details class="dc-detail-fold" data-history>
          <summary>${t('history.title')}</summary>
          <div data-history-body></div>
        </details>
      </section>`;
  }

  /**
   * Read the records the first time the section is opened.
   *
   * @param container what the card was drawn into
   */
  bind(container: HTMLElement): void {
    const fold = container.querySelector<HTMLDetailsElement>('[data-history]');
    const body = fold?.querySelector<HTMLElement>('[data-history-body]');
    if (!fold || !body) return;
    fold.addEventListener('toggle', () => {
      if (!fold.open || this.read) return;
      this.read = true;
      background(
        async () => {
          this.read = await this.feed.start(body);
        },
        'readHistory',
        this.options.report
      );
    });
  }
}
