/**
 * The search box of the header (#414): one box for the accounts, the groups
 * and the organizations, a few matches of each kind in a drop-down under it.
 *
 * Asked whether "Moreau" is a person, a group or a department, an
 * administrator opened each list in turn and typed the name again in each.
 * The box asks every kind at once, each on its own: a kind that fails says
 * so under its heading, the others still show what they found. The matches
 * shown are the first the directory finds, not the best: "See all" opens the
 * kind's list on the same search, where the others are.
 *
 * A combobox over a listbox, as the pickers' boxes are: the focus stays in
 * the box, the arrows walk the matches, Enter opens the one active, Escape
 * closes the drop-down and gives the focus back to where `/` took it from.
 *
 * @module twake-directory-manager/components/GlobalSearch
 */

import { SEARCH_MINIMUM, listFailure } from './EntityList';
import type { Translator } from '../i18n';
import { background, type Reporter } from '../shared/background';
import { html, render, type SafeHtml } from '../shared/html';

/** Wait after a keystroke before searching, as the lists and pickers do. */
const SEARCH_DELAY = 250;

/** Matches shown of each kind; a kind is asked one more, to know of others. */
export const SEARCH_SHOWN = 5;

/** The ids the box and its drop-down are found and tied together by. */
const BOX = 'dc-global-search';
const RESULTS = 'dc-global-search-results';
const OPTION = 'dc-global-search-option-';
const HEADING = 'dc-global-search-heading-';

/** One match: what it is called, what tells it apart, where its card is. */
export interface SearchHit {
  name: string;
  /** An address or a path; none when the entry has neither */
  detail?: string;
  /** The address of its card, after `#/` */
  path: string;
}

/** What one kind answered. */
export interface SearchAnswer {
  /** The matches, in the order the directory found them */
  hits: SearchHit[];
  /** Whether the directory left matches out of its answer */
  more: boolean;
}

/** One kind searched: its heading, its search, and where the others are. */
export interface SearchSection {
  heading: string;
  search(query: string): Promise<SearchAnswer>;
  /**
   * Open the kind's list on the same search, offered when there are more
   * matches than shown: "See all in Users"
   */
  seeAll?: { label: string; open(query: string): void };
  /**
   * Said under the matches when there are more and no list to see them in:
   * "More organizations match: refine the search."
   */
  moreNote?: string;
}

export interface GlobalSearchOptions {
  translator: Translator;
  /** The kinds searched, in the order they are shown */
  sections: SearchSection[];
  /** Open a card, its address after `#/` */
  go(path: string): void;
  /** Told of a failure in work nobody waits for; the log when absent */
  report?: Reporter;
}

/**
 * Whether a key pressed is the shortcut to the box: `/`, when it is not
 * typed into a field (#414).
 *
 * @param event the key pressed
 */
export function searchShortcut(event: KeyboardEvent): boolean {
  if (event.key !== '/' || event.defaultPrevented) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const target = event.target;
  return !(
    target instanceof Element &&
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
    )
  );
}

export class GlobalSearch {
  private input: HTMLInputElement | null = null;
  private results: HTMLElement | null = null;
  /** What each option of the drop-down does, by its index */
  private choices: (() => void)[] = [];
  private active = -1;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Which search is the current one: the answer of an earlier one is dropped */
  private generation = 0;
  /** Where the focus was when `/` brought it to the box */
  private previous: HTMLElement | null = null;

  constructor(private readonly options: GlobalSearchOptions) {}

  /**
   * Draw the box and its drop-down. Neither holds any text until a search
   * is typed: the header reads as it did.
   *
   * @param container element to fill
   */
  render(container: HTMLElement): void {
    const t = (key: string): string => this.options.translator.t(key);
    render(
      container,
      html`<input type="search" class="dc-input" id="${BOX}"
          autocomplete="off" role="combobox" aria-autocomplete="list"
          aria-expanded="false" aria-controls="${RESULTS}"
          aria-keyshortcuts="/" aria-label="${t('search.label')}"
          placeholder="${t('search.label')}" />
        <div class="dc-picker-results dc-global-search-results" id="${RESULTS}"
          role="listbox" aria-label="${t('search.results')}" hidden></div>`
    );
    this.input = container.querySelector<HTMLInputElement>(`#${BOX}`);
    this.results = container.querySelector<HTMLElement>(`#${RESULTS}`);
    this.bind();
  }

  /** Bring the focus to the box, as `/` does, its text selected. */
  focus(): void {
    const { input } = this;
    if (!input) return;
    const from = document.activeElement;
    this.previous =
      from instanceof HTMLElement && from !== document.body && from !== input
        ? from
        : null;
    input.focus();
    input.select();
  }

  private bind(): void {
    const { input, results } = this;
    if (!input || !results) return;
    const t = (key: string, values?: Record<string, string | number>): string =>
      this.options.translator.t(key, values);

    input.addEventListener('input', () => {
      if (this.timer) clearTimeout(this.timer);
      const query = input.value.trim();
      const ticket = ++this.generation;
      if (query.length < SEARCH_MINIMUM) {
        if (query.length === 0) this.close();
        else this.note(t('list.searchGuard', { count: SEARCH_MINIMUM }));
        return;
      }
      // The matches of the text typed before go at once: Enter would open
      // an entry the box no longer names.
      this.note(t('form.searching'));
      this.timer = setTimeout(() => this.run(query, ticket), SEARCH_DELAY);
    });

    input.addEventListener('keydown', event => this.key(event));

    // `mousedown`, not `click`: the box's blur closes the drop-down first.
    // A press anywhere in it keeps the focus in the box.
    results.addEventListener('mousedown', event => {
      event.preventDefault();
      const option = (event.target as HTMLElement).closest<HTMLElement>(
        '[data-choice]'
      );
      if (option) this.choose(Number(option.dataset.choice));
    });

    // A click outside, or Tab, leaves the box: the drop-down closes, and a
    // search still waiting is dropped.
    input.addEventListener('blur', () => {
      this.previous = null;
      this.drop();
      this.close();
    });
  }

  /** The keys of the box: the arrows, Enter and Escape. */
  private key(event: KeyboardEvent): void {
    const { input, results } = this;
    if (!input || !results) return;
    const key = event.key;
    if (key === 'Escape') {
      const open = !results.hidden;
      const back = this.previous;
      this.previous = null;
      this.drop();
      this.close();
      // Spent here, not on a panel behind.
      if (open || back) event.preventDefault();
      if (back?.isConnected) back.focus();
      return;
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      // The arrow opens again the drop-down Escape closed, as it opens a
      // select.
      const query = input.value.trim();
      if (results.hidden) {
        if (key === 'ArrowDown' && query.length >= SEARCH_MINIMUM) {
          event.preventDefault();
          this.drop();
          this.run(query, this.generation);
        }
        return;
      }
      if (this.choices.length === 0) return;
      event.preventDefault();
      const step = key === 'ArrowDown' ? 1 : -1;
      const count = this.choices.length;
      this.active = (this.active + step + count) % count;
      this.highlight();
      return;
    }
    if (key === 'Enter' && !results.hidden && this.active >= 0) {
      event.preventDefault();
      this.choose(this.active);
    }
  }

  /**
   * Search every kind at once, each on its own, and show what they answered
   * once all did, unless another search was started meanwhile.
   */
  private run(query: string, ticket: number): void {
    this.note(this.options.translator.t('form.searching'));
    const { sections } = this.options;
    background(
      async () => {
        const answers = await Promise.allSettled(
          sections.map(async section => section.search(query))
        );
        if (ticket === this.generation) this.paint(query, answers);
      },
      'globalSearch',
      this.options.report
    );
  }

  /** Show the answers, a section per kind that found or failed. */
  private paint(
    query: string,
    answers: PromiseSettledResult<SearchAnswer>[]
  ): void {
    const { results, options } = this;
    if (!results) return;
    const { translator } = options;
    const choices: (() => void)[] = [];
    const option = (
      body: SafeHtml,
      act: () => void,
      kind: string
    ): SafeHtml => {
      const index = choices.push(act) - 1;
      return html`<div role="option" id="${OPTION}${index}"
        class="dc-picker-option dc-global-search-option ${kind}"
        aria-selected="false" data-choice="${index}">${body}</div>`;
    };
    const sections = options.sections.map((section, index) => {
      const answer = answers[index];
      let body: SafeHtml;
      if (answer.status === 'rejected') {
        body = html`<div class="dc-picker-note" data-search-failure>${listFailure(
          answer.reason,
          translator
        )}</div>`;
      } else {
        const { hits, more } = answer.value;
        if (hits.length === 0) return null;
        const others = more || hits.length > SEARCH_SHOWN;
        const seeAll = others ? section.seeAll : undefined;
        const note = others && !seeAll ? section.moreNote : undefined;
        body = html`${hits.slice(0, SEARCH_SHOWN).map(hit =>
          option(
            html`<span class="dc-global-search-name">${hit.name}</span>${
              hit.detail
                ? // A space between, for the name a screen reader reads.
                  html` <span class="dc-global-search-detail">${hit.detail}</span>`
                : ''
            }`,
            () => options.go(hit.path),
            'dc-global-search-hit'
          )
        )}${
          seeAll
            ? option(
                html`${seeAll.label}`,
                () => seeAll.open(query),
                'dc-global-search-all'
              )
            : ''
        }${
          note
            ? html`<div class="dc-picker-note" data-search-more>${note}</div>`
            : ''
        }`;
      }
      return html`<div role="group" class="dc-global-search-group"
        aria-labelledby="${HEADING}${index}">
        <div class="dc-global-search-heading" id="${HEADING}${index}">${
          section.heading
        }</div>${body}</div>`;
    });
    const shown = sections.filter((section): section is SafeHtml => !!section);
    if (shown.length === 0) return this.note(translator.t('list.noMatch'));
    render(results, html`${shown}`);
    this.choices = choices;
    this.active = choices.length ? 0 : -1;
    this.open();
    this.highlight();
  }

  /** Mark the option the arrows reached, and tell the box which it is. */
  private highlight(): void {
    const { input, results } = this;
    if (!input || !results) return;
    for (const option of Array.from(
      results.querySelectorAll<HTMLElement>('[data-choice]')
    )) {
      const on = Number(option.dataset.choice) === this.active;
      option.classList.toggle('dc-active', on);
      option.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    if (this.active < 0) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    input.setAttribute('aria-activedescendant', `${OPTION}${this.active}`);
    // The arrows walk past what the drop-down shows: the option they reach
    // is brought into it.
    results
      .querySelector<HTMLElement>(`#${OPTION}${this.active}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  /** Do what an option offers, the box emptied and closed first. */
  private choose(index: number): void {
    const act = this.choices[index];
    if (!act || !this.input) return;
    this.previous = null;
    this.drop();
    this.close();
    this.input.value = '';
    act();
  }

  /** A line in place of the matches: nothing in it is an option. */
  private note(text: string): void {
    if (!this.results) return;
    this.choices = [];
    this.active = -1;
    render(this.results, html`<div class="dc-picker-note">${text}</div>`);
    this.open();
    this.highlight();
  }

  private open(): void {
    if (!this.input || !this.results) return;
    this.results.hidden = false;
    this.input.setAttribute('aria-expanded', 'true');
  }

  /** Close the drop-down, emptied: the header holds no text of it. */
  private close(): void {
    if (!this.input || !this.results) return;
    this.results.hidden = true;
    render(this.results, html``);
    this.choices = [];
    this.active = -1;
    this.input.setAttribute('aria-expanded', 'false');
    this.input.removeAttribute('aria-activedescendant');
  }

  /** Drop the search waiting for its delay, or for its answer. */
  private drop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.generation++;
  }
}
