/**
 * What _Add to a group…_ opens on an account's card: a search over the
 * groups, the groups chosen as tokens, and Add.
 *
 * Adding a newcomer to their team's groups follows every account creation,
 * and it took a trip to each group's form, one group at a time. The groups
 * are chosen here, from the account, and joined in one go.
 *
 * @module twake-directory-manager/components/GroupPicker
 */

import { SEARCH_MINIMUM, listFailure } from './EntityList';
import type { Translator } from '../i18n';
import { background, type Reporter } from '../shared/background';
import { html, render } from '../shared/html';
import type { Announce } from '../ui/announce';

/** Wait after a keystroke before searching, as the form's pickers do. */
const SEARCH_DELAY = 250;

/** A group offered, or chosen. */
export interface GroupChoice {
  dn: string;
  /** Its name, on the token once chosen */
  name: string;
  /** What the suggestion reads: its name, its type and its address */
  label: string;
}

/**
 * What a search answered, when it has more to say than the groups found: a
 * note under them, that the server cut its answer and a longer text would
 * find the ones left out.
 */
export interface GroupAnswer {
  choices: GroupChoice[];
  note?: string;
}

export interface GroupPickerOptions {
  translator: Translator;
  /**
   * Told of a failure in work the component starts without waiting for it
   * (see `background`); the console's own reporter, or the log when absent
   */
  report?: Reporter;
  /**
   * Says to a screen reader that a group was added to those chosen: the
   * frame's announcer
   */
  announce?: Announce;
  /**
   * The groups matching what was typed that may be offered: those the
   * caller writes, the account is not in yet. Answered with a note when the
   * list is not the whole answer
   */
  search(query: string): Promise<GroupChoice[] | GroupAnswer>;
  /**
   * Add the account to the groups chosen. Not asked of a picker that is a
   * field of another form (`field`)
   *
   * @returns the groups it could not join, with why, which the panel keeps
   */
  onAdd?(
    groups: GroupChoice[]
  ): Promise<{ left: GroupChoice[]; error?: string }>;
  /** Close the panel, unless the picker is a field of another form */
  onCancel?(): void;
  /**
   * What the field and its hint say, for a picker of something else than
   * groups: the members of a group
   */
  words?: { field: string; hint: string };
  /**
   * What to say when nothing is offered, where a rule left out what was
   * found: a shared mailbox takes the accounts of its domain only
   */
  emptyNote?(query: string): string | undefined;
  /**
   * Whether one choice is wanted, not several: a new pick replaces the one
   * held, as a single-valued field of a form does. The organization a
   * claimed entry goes into
   */
  single?: boolean;
  /**
   * What the button says, for the choice held: where a claimed entry goes.
   * "Add" by default
   */
  confirm?(chosen: GroupChoice[]): string;
  /**
   * What is chosen when the picker opens: the organization a claimed entry
   * was handed over to (#421)
   */
  chosen?: GroupChoice[];
  /**
   * The picker as one field of another form, without its own buttons: told
   * of each change of the choice, and saying `none` while nothing is chosen.
   * Whom a hand-over is for (#421)
   */
  field?: { none: string; onChange(chosen: GroupChoice[]): void };
  /**
   * What the ids of the picker's elements start with, `dc-group` by default:
   * another for each of several pickers on one page, the organizations of a
   * membership rule's conditions (#428)
   */
  id?: string;
}

export class GroupPicker {
  private readonly options: GroupPickerOptions;
  private chosen: GroupChoice[];

  constructor(options: GroupPickerOptions) {
    this.options = options;
    this.chosen = [...(options.chosen ?? [])];
  }

  /**
   * Render into the panel's body.
   *
   * @param container element to fill
   */
  render(container: HTMLElement): void {
    const { translator } = this.options;
    const t = (key: string, values?: Record<string, string | number>): string =>
      translator.t(key, values);
    const id = this.options.id ?? 'dc-group';
    const field = html`
        <div class="dc-field">
          <label for="${id}-search">${
            this.options.words?.field ?? t('groups.field')
          }</label>
          <div class="dc-tokens dc-picker">
            <ul class="dc-token-list" data-chosen></ul>
            <div class="dc-picker-box">
              <input id="${id}-search" type="search" class="dc-input"
                autocomplete="off" role="combobox" aria-autocomplete="list"
                aria-expanded="false" aria-controls="${id}-results"
                aria-describedby="${id}-hint" />
              <ul class="dc-picker-results" id="${id}-results"
                role="listbox" hidden></ul>
            </div>
          </div>
          <p class="dc-hint" id="${id}-hint">${
            this.options.words?.hint ??
            t('groups.search', { count: SEARCH_MINIMUM })
          }</p>
        </div>`;
    // A field of another form draws no form of its own: the form it stands
    // in has the buttons.
    if (this.options.field) {
      render(container, html`<div data-group-picker>${field}</div>`);
      this.bind(container);
      return;
    }
    render(
      container,
      html`
      <form class="dc-form" data-group-picker>
        ${field}
        <p class="dc-error-block" role="alert" data-error hidden></p>
        <div class="dc-form-actions">
          <button type="button" class="dc-button" data-cancel>${t(
            'app.cancel'
          )}</button>
          <button type="submit" class="dc-button dc-button-primary" data-add disabled>${this.confirmLabel()}</button>
        </div>
      </form>`
    );
    this.bind(container);
  }

  /** What the button says for the choice held. */
  private confirmLabel(): string {
    return (
      this.options.confirm?.(this.chosen) ??
      this.options.translator.t('groups.confirm')
    );
  }

  private bind(container: HTMLElement): void {
    const { translator } = this.options;
    const field = this.options.field;
    const id = this.options.id ?? 'dc-group';
    const picker = container.querySelector<HTMLElement>('[data-group-picker]');
    const input = picker?.querySelector<HTMLInputElement>(`#${id}-search`);
    const results = picker?.querySelector<HTMLElement>(`#${id}-results`);
    const tokens = picker?.querySelector<HTMLElement>('[data-chosen]');
    const error = picker?.querySelector<HTMLElement>('[data-error]');
    const add = picker?.querySelector<HTMLButtonElement>('[data-add]');
    if (!picker || !input || !results || !tokens) return;
    if (!field && (!error || !add)) return;
    let candidates: GroupChoice[] = [];
    let active = -1;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A search answered after a later keystroke is dropped.
    let generation = 0;
    let busy = false;
    // What the suggestions answer, for a note on why there are none.
    let asked = '';
    // What the search said under them: that it answered only the first.
    let note: string | undefined;

    const redraw = (): void => {
      render(
        tokens,
        html`${this.chosen.map(
          (group, index) => html`
        <li class="dc-token">
          <span title="${group.dn}">${group.name}</span>
          <button type="button" data-remove="${index}"
            aria-label="${translator.t('form.removeValue', {
              value: group.name,
            })}">×</button>
        </li>`
        )}${
          field && this.chosen.length === 0
            ? html`<li class="dc-token-none" data-none>${field.none}</li>`
            : ''
        }`
      );
      if (field) {
        field.onChange([...this.chosen]);
        return;
      }
      if (!add) return;
      add.disabled = busy || this.chosen.length === 0;
      // The button may name the choice held, where a claimed entry goes:
      // written anew when that changes, and left alone otherwise.
      const label = this.confirmLabel();
      if (add.textContent !== label) add.textContent = label;
    };
    const close = (): void => {
      results.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    };
    // A note is no option: nothing in the list is active while it shows.
    const message = (text: string): void => {
      candidates = [];
      active = -1;
      render(
        results,
        html`<li class="dc-picker-note" role="presentation">${text}</li>`
      );
      results.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      input.removeAttribute('aria-activedescendant');
    };
    const paint = (): void => {
      // Nothing offered from a cut answer is no "nothing matches": the
      // matches left out may be the ones looked for.
      if (candidates.length === 0)
        return message(
          note ??
            this.options.emptyNote?.(asked) ??
            translator.t('list.noMatch')
        );
      render(
        results,
        html`${candidates.map(
          (candidate, index) => html`
        <li id="${id}-option-${index}" role="option"
          class="dc-picker-option${index === active ? ' dc-active' : ''}"
          aria-selected="${index === active ? 'true' : 'false'}"
          data-candidate="${index}" title="${candidate.dn}">${
            candidate.label
          }</li>`
        )}${
          note
            ? html`<li class="dc-picker-note" role="presentation" data-picker-cut>${note}</li>`
            : ''
        }`
      );
      results.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      if (active < 0) return;
      input.setAttribute('aria-activedescendant', `${id}-option-${active}`);
      // The arrows walk past what the list shows: the option they reach is
      // brought into it.
      results
        .querySelector<HTMLElement>(`#${id}-option-${active}`)
        ?.scrollIntoView?.({ block: 'nearest' });
    };
    const held = (dn: string): boolean =>
      this.chosen.some(group => group.dn.toLowerCase() === dn.toLowerCase());
    // A search waiting for its delay, or for its answer, is dropped: it would
    // open the list again once a group is picked or the box left, and the
    // next Enter would pick a group rather than add the chosen ones.
    const drop = (): void => {
      if (timer) clearTimeout(timer);
      timer = undefined;
      generation++;
    };
    const choose = (candidate: GroupChoice): void => {
      drop();
      if (this.options.single) {
        // One place to go: the pick replaces the one held, and the box is
        // given back, its search done.
        this.chosen = [candidate];
        redraw();
        input.value = '';
        close();
        this.options.announce?.(
          translator.t('form.chosenOne', { value: candidate.name })
        );
        return;
      }
      const already = held(candidate.dn);
      if (!already) this.chosen.push(candidate);
      redraw();
      // The panel holds several groups: the search it was picked from stays
      // while it still has something to offer, so the next one is a click or
      // Enter away, not another query. A search with nothing left gives the
      // box back, ready for the next one.
      if (!already)
        this.options.announce?.(
          translator.t('form.chosen', { value: candidate.name })
        );
      candidates = candidates.filter(other => other.dn !== candidate.dn);
      if (candidates.length === 0) {
        input.value = '';
        close();
        return;
      }
      active = 0;
      paint();
    };

    const run = (query: string, ticket: number): void => {
      asked = query;
      note = undefined;
      message(translator.t('form.searching'));
      this.options
        .search(query)
        .then(found => {
          if (ticket !== generation) return;
          const answer = Array.isArray(found) ? { choices: found } : found;
          // What is already chosen is not offered again.
          candidates = answer.choices.filter(candidate => !held(candidate.dn));
          note = answer.note;
          active = candidates.length ? 0 : -1;
          paint();
          // Under the list, which a screen reader walking the options with
          // the arrows never reaches: said as it is shown.
          if (note) this.options.announce?.(note);
        })
        .catch((err: unknown) => {
          if (ticket === generation) message(listFailure(err, translator));
        });
    };

    input.addEventListener('input', () => {
      if (timer) clearTimeout(timer);
      const query = input.value.trim();
      const ticket = ++generation;
      if (query.length < SEARCH_MINIMUM) {
        if (query.length === 0) close();
        else
          message(translator.t('list.searchGuard', { count: SEARCH_MINIMUM }));
        return;
      }
      // The suggestions of the text typed before go at once: until the new
      // search answers, Enter or a click would pick a group the box no
      // longer names.
      message(translator.t('form.searching'));
      timer = setTimeout(() => run(query, ticket), SEARCH_DELAY);
    });

    input.addEventListener('keydown', event => {
      const key = event.key;
      if (key === 'Escape') {
        // The suggestions close, not the panel.
        if (!results.hidden) event.preventDefault();
        drop();
        close();
        return;
      }
      // The arrow opens again the list Escape closed, as it opens a select.
      const query = input.value.trim();
      if (
        key === 'ArrowDown' &&
        results.hidden &&
        query.length >= SEARCH_MINIMUM
      ) {
        event.preventDefault();
        drop();
        run(query, generation);
        return;
      }
      if (results.hidden || candidates.length === 0) {
        // Enter in an empty search adds what is chosen, as the button does;
        // in a search still answering, it waits for a suggestion.
        if (key === 'Enter' && input.value.trim()) event.preventDefault();
        return;
      }
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        const step = key === 'ArrowDown' ? 1 : -1;
        active = (active + step + candidates.length) % candidates.length;
        paint();
      } else if (key === 'Enter') {
        event.preventDefault();
        if (active >= 0) choose(candidates[active]);
      }
    });

    // `mousedown`, not `click`: the input's blur closes the list first.
    results.addEventListener('mousedown', event => {
      const item = (event.target as HTMLElement).closest<HTMLElement>(
        '[data-candidate]'
      );
      if (!item) return;
      event.preventDefault();
      choose(candidates[Number(item.dataset.candidate)]);
    });
    input.addEventListener('blur', () => {
      drop();
      close();
    });

    tokens.addEventListener('click', event => {
      const button = (event.target as HTMLElement).closest<HTMLElement>(
        '[data-remove]'
      );
      if (!button) return;
      this.chosen.splice(Number(button.dataset.remove), 1);
      redraw();
      // The token and its button are gone: the focus goes back to the box,
      // and the group just removed is offered again by the search still in
      // it, rather than after another keystroke.
      input.focus();
      const query = input.value.trim();
      if (query.length >= SEARCH_MINIMUM) {
        drop();
        run(query, generation);
      }
    });

    // What is chosen already, or that nothing is.
    redraw();
    // A field of another form: that form has the buttons, and acts.
    const onAdd = this.options.onAdd?.bind(this.options);
    if (field || !error || !onAdd) return;

    container
      .querySelector('[data-cancel]')
      ?.addEventListener('click', () => this.options.onCancel?.());

    picker.addEventListener('submit', event => {
      event.preventDefault();
      if (busy || this.chosen.length === 0) return;
      busy = true;
      error.hidden = true;
      redraw();
      const groups = [...this.chosen];
      background(
        () =>
          onAdd(groups)
            .catch((err: unknown) => ({
              left: groups,
              error: err instanceof Error ? err.message : String(err),
            }))
            .then(({ left, error: why }) => {
              busy = false;
              this.chosen = left;
              redraw();
              if (why) {
                error.textContent = why;
                error.hidden = false;
              }
            }),
        'options.onAdd',
        this.options.report
      );
    });
  }
}
