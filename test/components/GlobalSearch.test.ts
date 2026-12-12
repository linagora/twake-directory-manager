/**
 * The header's search box (#414), mounted into the page as the reader has
 * it: the kinds asked at once, their sections, a kind failing alone, the
 * keyboard, See all, the minimum length and an answer arriving late.
 */
import { expect } from 'chai';
import {
  GlobalSearch,
  searchShortcut,
  type SearchAnswer,
  type SearchHit,
  type SearchSection,
} from '../../src/components/GlobalSearch';
import { Translator } from '../../src/i18n';
import { gate, until } from '../support/act';

/** Accounts named after a number, `count` of them. */
const people = (count: number): SearchHit[] =>
  Array.from({ length: count }, (_, i) => ({
    name: `Person ${i + 1}`,
    detail: `person${i + 1}@example.com`,
    path: `users/person${i + 1}`,
  }));

describe('GlobalSearch', () => {
  /** The box, its drop-down, and what it was asked and did. */
  const mount = (
    sections: SearchSection[],
    language = 'en'
  ): {
    input: HTMLInputElement;
    results: HTMLElement;
    opened: string[];
    search: GlobalSearch;
    type(text: string): void;
    press(key: string): boolean;
    headings(): string[];
    options(): string[];
    settled(): Promise<void>;
  } => {
    const container = document.createElement('div');
    document.body.append(container);
    const opened: string[] = [];
    const search = new GlobalSearch({
      translator: new Translator(language),
      sections,
      go: path => opened.push(path),
    });
    search.render(container);
    const input = container.querySelector<HTMLInputElement>('[role=combobox]');
    const results = container.querySelector<HTMLElement>('[role=listbox]');
    if (!input || !results) throw new Error('no search box');
    const type = (text: string): void => {
      input.focus();
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const press = (key: string): boolean => {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      });
      input.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const texts = (selector: string): string[] =>
      Array.from(results.querySelectorAll(selector)).map(
        element => element.textContent?.trim().replace(/\s+/g, ' ') ?? ''
      );
    return {
      input,
      results,
      opened,
      search,
      type,
      press,
      headings: () => texts('.dc-global-search-heading'),
      options: () => texts('[role=option]'),
      settled: () =>
        until(() => results.querySelector('[role=group]') !== null),
    };
  };

  /** A kind answering what it is given, recording what it was asked. */
  const kind = (
    heading: string,
    answer: (query: string) => Promise<SearchAnswer>,
    asked: string[] = [],
    seeAll?: SearchSection['seeAll']
  ): SearchSection => ({
    heading,
    search: query => {
      asked.push(query);
      return answer(query);
    },
    seeAll,
  });

  it('should ask each kind once the typing settles, with the text trimmed', async () => {
    const asked: string[] = [];
    const sections = [
      kind('People', async () => ({ hits: people(1), more: false }), asked),
      kind('Groups', async () => ({ hits: [], more: false }), asked),
      kind(
        'Organizations',
        async () => ({
          hits: [{ name: 'Engineering', path: 'organizations/ou%3DEng' }],
          more: false,
        }),
        asked
      ),
    ];
    const { type, results, headings, settled } = mount(sections);
    type('en');
    type('eng');
    type(' engi ');
    // Waiting for the typing to settle: nothing asked yet.
    expect(results.textContent).to.include('Searching…');
    expect(asked).to.deep.equal([]);
    await settled();
    expect(asked).to.deep.equal(['engi', 'engi', 'engi']);
    // A kind that found nothing has no section.
    expect(headings()).to.deep.equal(['People', 'Organizations']);
  });

  it('should ask nothing below three characters, and say how many to type', async () => {
    const asked: string[] = [];
    const { type, input, results } = mount([
      kind('People', async () => ({ hits: people(1), more: false }), asked),
    ]);
    type('en');
    expect(results.hidden).to.equal(false);
    expect(input.getAttribute('aria-expanded')).to.equal('true');
    expect(results.textContent).to.equal(
      'Type at least 3 characters to search'
    );
    type('');
    expect(results.hidden).to.equal(true);
    expect(input.getAttribute('aria-expanded')).to.equal('false');
    // Closed, the drop-down holds no text: the header reads as before.
    expect(results.textContent).to.equal('');
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(asked).to.deep.equal([]);
  });

  it('should show five matches of a kind, its name and its address, and See all when there are more', async () => {
    const all: string[] = [];
    const { type, options, settled, press, opened } = mount([
      kind('People', async () => ({ hits: people(6), more: false }), [], {
        label: 'See all in Users',
        open: query => all.push(query),
      }),
      kind(
        'Groups',
        async () => ({
          hits: [{ name: 'eng-team', detail: 'eng@example.com', path: 'g/1' }],
          more: false,
        }),
        [],
        { label: 'See all in Groups', open: query => all.push(query) }
      ),
    ]);
    type('person');
    await settled();
    expect(options()).to.deep.equal([
      'Person 1 person1@example.com',
      'Person 2 person2@example.com',
      'Person 3 person3@example.com',
      'Person 4 person4@example.com',
      'Person 5 person5@example.com',
      'See all in Users',
      // One group, all there is: no See all.
      'eng-team eng@example.com',
    ]);
    // See all opens the kind's list on the same search.
    press('ArrowUp');
    press('ArrowUp');
    expect(press('Enter')).to.equal(true);
    expect(all).to.deep.equal(['person']);
    expect(opened).to.deep.equal([]);
  });

  it('should offer See all when the directory says it left matches out', async () => {
    const { type, options, settled } = mount([
      kind('People', async () => ({ hits: people(2), more: true }), [], {
        label: 'See all in Users',
        open: () => undefined,
      }),
    ]);
    type('person');
    await settled();
    expect(options()).to.include('See all in Users');
  });

  it('should say a kind failed under its heading, and show what the others found', async () => {
    const refused = Object.assign(new Error('Forbidden'), { status: 403 });
    const { type, headings, options, results, settled } = mount([
      kind('People', async () => ({ hits: people(1), more: false })),
      kind('Groups', async () => Promise.reject(refused)),
      kind('Organizations', () => {
        throw new Error('directory down');
      }),
    ]);
    type('person');
    await settled();
    expect(headings()).to.deep.equal(['People', 'Groups', 'Organizations']);
    expect(options()).to.deep.equal(['Person 1 person1@example.com']);
    const failures = Array.from(
      results.querySelectorAll('[data-search-failure]')
    ).map(note => note.textContent);
    expect(failures).to.deep.equal([
      'You may not see these entries',
      'directory down',
    ]);
  });

  it('should say when nothing matches', async () => {
    const { type, results } = mount([
      kind('People', async () => ({ hits: [], more: false })),
    ]);
    type('zzzz');
    await until(() => !results.textContent?.includes('Searching'));
    expect(results.textContent).to.equal('No entry matches this search');
    expect(results.querySelectorAll('[role=option]')).to.have.length(0);
  });

  it('should walk the matches with the arrows, round, and open the active one with Enter', async () => {
    const { type, press, input, results, opened, settled } = mount([
      kind('People', async () => ({ hits: people(2), more: false })),
      kind('Organizations', async () => ({
        hits: [{ name: 'Sales', path: 'organizations/sales' }],
        more: false,
      })),
    ]);
    type('sales');
    await settled();
    const active = (): string | null =>
      input.getAttribute('aria-activedescendant');
    expect(input.getAttribute('aria-controls')).to.equal(results.id);
    expect(active()).to.equal('dc-global-search-option-0');
    expect(press('ArrowDown')).to.equal(true);
    expect(active()).to.equal('dc-global-search-option-1');
    expect(
      results
        .querySelector('#dc-global-search-option-1')
        ?.getAttribute('aria-selected')
    ).to.equal('true');
    expect(
      results
        .querySelector('#dc-global-search-option-0')
        ?.getAttribute('aria-selected')
    ).to.equal('false');
    press('ArrowDown');
    press('ArrowDown');
    // Round: past the last, the first.
    expect(active()).to.equal('dc-global-search-option-0');
    press('ArrowUp');
    expect(active()).to.equal('dc-global-search-option-2');
    expect(press('Enter')).to.equal(true);
    expect(opened).to.deep.equal(['organizations/sales']);
    // Done: the box is emptied and closed.
    expect(input.value).to.equal('');
    expect(results.hidden).to.equal(true);
    expect(input.getAttribute('aria-expanded')).to.equal('false');
    expect(active()).to.equal(null);
  });

  it('should open a match clicked', async () => {
    const { type, results, opened, settled } = mount([
      kind('People', async () => ({ hits: people(2), more: false })),
    ]);
    type('person');
    await settled();
    const second = results.querySelector<HTMLElement>(
      '#dc-global-search-option-1 .dc-global-search-name'
    );
    second?.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    expect(opened).to.deep.equal(['users/person2']);
  });

  it('should close on Escape and give the focus back to where / took it from', async () => {
    const { type, press, input, results, search, settled } = mount([
      kind('People', async () => ({ hits: people(1), more: false })),
    ]);
    const before = document.createElement('button');
    document.body.append(before);
    before.focus();
    search.focus();
    expect(document.activeElement).to.equal(input);
    type('person');
    await settled();
    // Spent here: a panel behind does not close on it.
    expect(press('Escape')).to.equal(true);
    expect(results.hidden).to.equal(true);
    expect(results.textContent).to.equal('');
    expect(document.activeElement).to.equal(before);
  });

  it('should reopen on ArrowDown what Escape closed, and close when the box is left', async () => {
    const asked: string[] = [];
    const { type, press, input, results, settled } = mount([
      kind('People', async () => ({ hits: people(1), more: false }), asked),
    ]);
    type('person');
    await settled();
    // Not reached by `/`: Escape closes, the focus stays in the box.
    press('Escape');
    expect(document.activeElement).to.equal(input);
    expect(results.hidden).to.equal(true);
    press('ArrowDown');
    await settled();
    expect(results.hidden).to.equal(false);
    expect(asked).to.deep.equal(['person', 'person']);
    // A click outside takes the focus away: the drop-down closes.
    input.blur();
    expect(results.hidden).to.equal(true);
  });

  it('should drop the answer of a search the reader typed past', async () => {
    const first = gate();
    const { type, options, results, settled } = mount([
      kind('People', async query => {
        if (query === 'pers') {
          await first.opened;
          return { hits: [{ name: 'Old', path: 'users/old' }], more: false };
        }
        return { hits: [{ name: 'New', path: 'users/new' }], more: false };
      }),
    ]);
    type('pers');
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(results.textContent).to.include('Searching…');
    type('person');
    await settled();
    expect(options()).to.deep.equal(['New']);
    first.open();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(options()).to.deep.equal(['New']);
  });

  it('should be said in French', async () => {
    const { input, type, results } = mount(
      [kind('Personnes', async () => ({ hits: [], more: false }))],
      'fr'
    );
    expect(input.getAttribute('aria-label')).to.equal(
      'Rechercher dans l’annuaire'
    );
    expect(results.getAttribute('aria-label')).to.equal(
      'Comptes, groupes et organisations trouvés'
    );
    type('zzzz');
    await until(() => !results.textContent?.includes('Recherche'));
    expect(results.textContent).to.equal('Aucune entrée ne correspond');
  });

  describe('the / shortcut', () => {
    const key = (
      target: EventTarget,
      init: KeyboardEventInit = {}
    ): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', {
        key: '/',
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    };

    it('should be taken outside a field', () => {
      const button = document.createElement('button');
      document.body.append(button);
      expect(searchShortcut(key(document.body))).to.equal(true);
      expect(searchShortcut(key(button))).to.equal(true);
      // Shift is how some keyboards type it.
      expect(searchShortcut(key(button, { shiftKey: true }))).to.equal(true);
    });

    it('should not be taken while typing in a field, nor with a modifier', () => {
      const input = document.createElement('input');
      const area = document.createElement('textarea');
      const editable = document.createElement('div');
      editable.setAttribute('contenteditable', 'true');
      document.body.append(input, area, editable);
      expect(searchShortcut(key(input))).to.equal(false);
      expect(searchShortcut(key(area))).to.equal(false);
      expect(searchShortcut(key(editable))).to.equal(false);
      expect(searchShortcut(key(document.body, { ctrlKey: true }))).to.equal(
        false
      );
      expect(searchShortcut(key(document.body, { key: 'a' }))).to.equal(false);
    });
  });
});
