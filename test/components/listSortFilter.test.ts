/**
 * A list sorted by a column and filtered by state, type and organization, in
 * the browser over the rows it read (#409): the helpers of
 * src/components/listSort.ts and listFilters.ts, and EntityList drawn.
 */
import { expect } from 'chai';
import {
  EntityList,
  type ListOptions,
  type ListView,
} from '../../src/components/EntityList';
import {
  filterAttributes,
  filterChoices,
  inOrganization,
  kept,
  organizationChoices,
} from '../../src/components/listFilters';
import {
  nextSort,
  sortKey,
  sortRows,
  type SortKey,
} from '../../src/components/listSort';
import { parseCsv } from '../../src/csv';
import { Translator } from '../../src/i18n';
import type { EntityDescriptor, Entry } from '../../src/types';
import { until } from '../support/act';
import { page } from '../support/dom';
import { groups, twakeGroups, users } from '../fixtures/entities';

const ACTIVE = 'cn=active';
const DISABLED = 'cn=disabled';
const states: Record<string, string> = {
  [ACTIVE]: 'Active',
  [DISABLED]: 'Disabled',
};

/** An account of the list. */
const account = (
  uid: string,
  cn: string,
  path: string,
  state = ACTIVE
): Entry => ({
  uid,
  cn,
  mail: `${uid}@example.com`,
  twakeDepartmentPath: path,
  twakeAccountStatus: state,
});

const accounts: Record<string, Entry> = {
  carol: account('carol', 'Carol Évrard', 'Engineering'),
  dave: account('dave', 'dave Durand', 'Engineering / Backend'),
  frank: account('frank', 'Frank Faure', 'Engineering / Backend', DISABLED),
  ada: account('ada', 'Ada Admin', 'Human Resources'),
  sophie: account('sophie', 'Sophie Martin', 'Sales', DISABLED),
};

/** The identifiers of the rows drawn, in order. */
const rows = (container: HTMLElement): string[] =>
  Array.from(container.querySelectorAll<HTMLElement>('tbody tr')).map(
    row => row.dataset.id ?? ''
  );

/** The list drawn over these entries; what it asked the server. */
async function drawn(
  options: Partial<ListOptions> & { entries?: Record<string, Entry> } = {},
  truncated = false
): Promise<{
  container: HTMLElement;
  asked: string[];
  view: ListView;
}> {
  const container = page();
  const asked: string[] = [];
  const view = options.view ?? {};
  await new EntityList({
    entity: users,
    translator: new Translator('en'),
    load: search => {
      asked.push(search);
      return Promise.resolve({
        entries: options.entries ?? accounts,
        truncated,
      });
    },
    listable: true,
    pointerLabel: dn => states[dn],
    onOpen: () => undefined,
    onDelete: () => Promise.resolve(false),
    canDelete: false,
    ...options,
    view,
  }).render(container);
  return { container, asked, view };
}

/** Click a column's heading, by its attribute. */
const sortBy = (container: HTMLElement, column: string): void =>
  container.querySelector<HTMLElement>(`[data-sort="${column}"]`)?.click();

/** Choose a value in a filter's select. */
const choose = (container: HTMLElement, name: string, value: string): void => {
  const select = container.querySelector<HTMLSelectElement>(
    `[data-filter-by="${name}"]`
  );
  if (!select) throw new Error(`no filter ${name}`);
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
};

/** Type an organization in its filter and leave the field. */
const organization = (container: HTMLElement, path: string): void => {
  const input = container.querySelector<HTMLInputElement>(
    '[data-filter-organization]'
  );
  if (!input) throw new Error('no organization filter');
  input.value = path;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

/** The `aria-sort` of a column's heading. */
const ariaSort = (container: HTMLElement, column: string): string | null =>
  container
    .querySelector(`[data-sort="${column}"]`)
    ?.closest('th')
    ?.getAttribute('aria-sort') ?? null;

/** What a click on a control hands the browser as a CSV file. */
async function saved(click: () => void): Promise<string> {
  const create = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  const anchor = HTMLAnchorElement.prototype.click;
  let blob: Blob | undefined;
  URL.createObjectURL = (made: Blob): string => {
    blob = made;
    return 'blob:stub';
  };
  URL.revokeObjectURL = () => undefined;
  HTMLAnchorElement.prototype.click = () => undefined;
  try {
    click();
  } finally {
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    HTMLAnchorElement.prototype.click = anchor;
  }
  return (await blob?.text()) ?? '';
}

describe('listSort', () => {
  it('should sort a column ascending, then descending, another one ascending', () => {
    expect(nextSort(undefined, 'cn', 'uid')).to.deep.equal({ column: 'cn' });
    expect(nextSort({ column: 'cn' }, 'cn', 'uid')).to.deep.equal({
      column: 'cn',
      descending: true,
    });
    expect(
      nextSort({ column: 'cn', descending: true }, 'cn', 'uid')
    ).to.deep.equal({ column: 'cn', descending: false });
    // The identifier is sorted ascending already: a click turns it around.
    expect(nextSort(undefined, 'uid', 'uid')).to.deep.equal({
      column: 'uid',
      descending: true,
    });
    expect(
      nextSort({ column: 'cn', descending: true }, 'mail', 'uid')
    ).to.deep.equal({ column: 'mail' });
  });

  it('should compare a number, a size, a date and a text each in its way', () => {
    expect(sortKey({ type: 'integer' }, '12', '12')).to.equal(12);
    expect(sortKey({ type: 'number' }, 'twelve', 'twelve')).to.equal(undefined);
    expect(
      sortKey({ type: 'string', normalize: 'byteSize' }, '4GB', '4 GB')
    ).to.equal(4e9);
    // Both ways a directory writes a date, to the second.
    expect(
      sortKey({ type: 'date' }, '2026-12-12', '12 December 2026')
    ).to.equal(20261212000000);
    expect(
      sortKey({ type: 'date' }, '20261212093000Z', '12 December 2026')
    ).to.equal(20261212093000);
    expect(sortKey({ type: 'pointer' }, 'cn=disabled', 'Disabled')).to.equal(
      'Disabled'
    );
    expect(sortKey(undefined, '  ', '')).to.equal(undefined);
  });

  it('should sort without case or accents, numbers by value, empty values last', () => {
    const entries: [string, Entry][] = [
      ['b', { v: 'émile' }],
      ['a', { v: 'Zoé' }],
      ['c', { v: 'E-10' }],
      ['d', { v: 'E-9' }],
      ['g', {}],
      ['e', {}],
      ['f', { v: 'emile' }],
    ];
    const key = (entry: Entry): SortKey => (entry.v as string) || undefined;
    const ids = (sorted: [string, Entry][]): string[] =>
      sorted.map(([id]) => id);
    expect(
      ids(sortRows(entries, { column: 'v' }, 'id', key, 'en'))
    ).to.deep.equal(['d', 'c', 'b', 'f', 'a', 'e', 'g']);
    // Turned around, the empty value still last, equal values by identifier.
    expect(
      ids(sortRows(entries, { column: 'v', descending: true }, 'id', key, 'en'))
    ).to.deep.equal(['a', 'b', 'f', 'c', 'd', 'e', 'g']);
    // No order chosen, or the first column: by identifier.
    expect(ids(sortRows(entries, undefined, 'id', key, 'en'))).to.deep.equal([
      'a',
      'b',
      'c',
      'd',
      'e',
      'f',
      'g',
    ]);
    expect(
      ids(
        sortRows(entries, { column: 'id', descending: true }, 'id', key, 'en')
      )
    ).to.deep.equal(['g', 'f', 'e', 'd', 'c', 'b', 'a']);
  });

  it('should sort numbers as numbers', () => {
    const entries: [string, Entry][] = [
      ['a', { n: '10' }],
      ['b', { n: '9' }],
      ['c', { n: '100' }],
    ];
    const key = (entry: Entry): SortKey => Number(entry.n);
    expect(
      sortRows(entries, { column: 'n' }, 'id', key, 'en').map(([id]) => id)
    ).to.deep.equal(['b', 'a', 'c']);
  });
});

describe('listFilters', () => {
  it('should filter by the state, group type and list type the schema has', () => {
    expect(filterAttributes(users)).to.deep.equal(['twakeAccountStatus']);
    expect(filterAttributes(groups)).to.deep.equal([]);
    const typed: EntityDescriptor = {
      ...groups,
      schema: {
        attributes: {
          ...groups.schema.attributes,
          businessCategory: { type: 'pointer', role: 'writePolicy' },
          twakeMailboxType: { type: 'pointer', role: 'mailboxType' },
        },
      },
    };
    expect(filterAttributes(typed)).to.deep.equal([
      'twakeMailboxType',
      'businessCategory',
    ]);
  });

  it('should keep an organization and, unless left out, what lies under it', () => {
    expect(inOrganization('Sales', 'sales', true, ' / ')).to.equal(true);
    expect(inOrganization('Sales / France', 'Sales', true, ' / ')).to.equal(
      true
    );
    expect(inOrganization('Sales / France', 'Sales', false, ' / ')).to.equal(
      false
    );
    expect(inOrganization('Presales', 'Sales', true, ' / ')).to.equal(false);
    expect(inOrganization('Sales Ops', 'Sales', true, ' / ')).to.equal(false);
  });

  it('should keep a row holding every value chosen, in the organization chosen', () => {
    const filter = {
      values: { twakeAccountStatus: 'CN=Disabled' },
      under: 'Engineering',
      subOrganizations: true,
      path: 'twakeDepartmentPath',
      separator: ' / ',
    };
    expect(kept(accounts.frank, filter)).to.equal(true);
    expect(kept(accounts.dave, filter)).to.equal(false);
    expect(kept(accounts.sophie, filter)).to.equal(false);
    expect(kept(accounts.sophie, { ...filter, under: undefined })).to.equal(
      true
    );
    expect(
      kept(accounts.frank, { ...filter, values: {}, subOrganizations: false })
    ).to.equal(false);
  });

  it('should offer the states first, then the values read, then the one chosen', () => {
    const choices = filterChoices(
      users,
      'twakeAccountStatus',
      [
        ['x', { twakeAccountStatus: 'cn=noaccess' }],
        ['y', { twakeAccountStatus: 'CN=Active' }],
      ],
      'cn=archived',
      value => states[value] ?? value.slice(3)
    );
    expect(choices).to.deep.equal([
      { value: ACTIVE, label: 'Active' },
      { value: DISABLED, label: 'Disabled' },
      { value: 'cn=archived', label: 'archived' },
      { value: 'cn=noaccess', label: 'noaccess' },
    ]);
  });

  it('should offer the organizations read and those above them', () => {
    expect(
      organizationChoices(
        Object.entries(accounts),
        'twakeDepartmentPath',
        ' / '
      )
    ).to.deep.equal([
      'Engineering',
      'Engineering / Backend',
      'Human Resources',
      'Sales',
    ]);
  });
});

describe('EntityList sorted and filtered (#409)', () => {
  it('should sort by a column from its heading, ascending then descending, and say so', async () => {
    const { container, view } = await drawn();
    // By identifier until a heading is clicked.
    expect(rows(container)).to.deep.equal([
      'ada',
      'carol',
      'dave',
      'frank',
      'sophie',
    ]);
    expect(ariaSort(container, 'uid')).to.equal('ascending');
    expect(ariaSort(container, 'cn')).to.equal(null);
    const button = container.querySelector<HTMLElement>('[data-sort="cn"]');
    expect(button?.tagName).to.equal('BUTTON');
    expect(button?.getAttribute('type')).to.equal('button');

    button?.focus();
    sortBy(container, 'cn');
    // Without case or accents: Carol Évrard before dave Durand.
    expect(rows(container)).to.deep.equal([
      'ada',
      'carol',
      'dave',
      'frank',
      'sophie',
    ]);
    expect(ariaSort(container, 'cn')).to.equal('ascending');
    expect(ariaSort(container, 'uid')).to.equal(null);
    // The focus stays on the heading drawn anew.
    expect(document.activeElement?.getAttribute('data-sort')).to.equal('cn');

    sortBy(container, 'cn');
    expect(rows(container)).to.deep.equal([
      'sophie',
      'frank',
      'dave',
      'carol',
      'ada',
    ]);
    expect(ariaSort(container, 'cn')).to.equal('descending');
    expect(view.sort).to.deep.equal({ column: 'cn', descending: true });
  });

  it('should sort a state by its name, and the department path as text', async () => {
    const { container } = await drawn();
    sortBy(container, 'twakeAccountStatus');
    // Active, then Disabled: by name, not by DN.
    expect(rows(container)).to.deep.equal([
      'ada',
      'carol',
      'dave',
      'frank',
      'sophie',
    ]);
    sortBy(container, 'twakeAccountStatus');
    expect(rows(container).slice(0, 2)).to.deep.equal(['frank', 'sophie']);
    sortBy(container, 'twakeDepartmentPath');
    expect(rows(container)).to.deep.equal([
      'carol',
      'dave',
      'frank',
      'ada',
      'sophie',
    ]);
  });

  it('should sort dates and sizes by their value, not as shown', async () => {
    const stored: EntityDescriptor = {
      ...groups,
      mainAttribute: 'cn',
      schema: {
        attributes: {
          cn: { type: 'string' },
          since: { type: 'date' },
          quota: { type: 'string', normalize: 'byteSize' },
        },
      },
    };
    const { container } = await drawn({
      entity: stored,
      entries: {
        a: { cn: 'a', since: '2026-02-01', quota: '2147483648' },
        b: { cn: 'b', since: '2025-12-31', quota: '536870912' },
        c: { cn: 'c', since: '20260115000000Z', quota: '1073741824' },
      },
    });
    sortBy(container, 'since');
    // As shown, "1 February 2026" would come first.
    expect(rows(container)).to.deep.equal(['b', 'c', 'a']);
    sortBy(container, 'quota');
    // As shown, "1 GB" before "512 MB" before "2 GB".
    expect(rows(container)).to.deep.equal(['b', 'c', 'a']);
    sortBy(container, 'quota');
    expect(rows(container)).to.deep.equal(['a', 'c', 'b']);
  });

  it('should keep the order across a new search, and from one drawing to the next', async () => {
    const view: ListView = { sort: { column: 'cn', descending: true } };
    const { container, asked } = await drawn({ view });
    expect(rows(container)[0]).to.equal('sophie');
    const search = container.querySelector<HTMLInputElement>('[data-search]');
    if (!search) throw new Error('no search');
    search.value = 'example';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => asked.includes('example'));
    await until(() => rows(container).length === 5);
    expect(rows(container)[0]).to.equal('sophie');
    expect(ariaSort(container, 'cn')).to.equal('descending');
  });

  it('should filter by state over every page, and count what it filtered from', async () => {
    const announced: string[] = [];
    const { container, view } = await drawn({
      announce: text => announced.push(text),
    });
    const select = container.querySelector('[data-filter-by]');
    expect(
      Array.from(select?.querySelectorAll('option') ?? []).map(
        option => option.textContent
      )
    ).to.deep.equal(['All', 'Active', 'Disabled']);
    // Named by its label alone, not by the label and the value shown.
    expect(select?.getAttribute('aria-label')).to.equal(
      select?.closest('label')?.querySelector('span')?.textContent
    );
    expect(select?.getAttribute('aria-label')).to.not.equal('');

    choose(container, 'twakeAccountStatus', DISABLED);
    expect(rows(container)).to.deep.equal(['frank', 'sophie']);
    expect(container.querySelector('.dc-count')?.textContent).to.equal(
      '1–2 of 2 (filtered from 5)'
    );
    expect(announced[announced.length - 1]).to.equal(
      '1–2 of 2 (filtered from 5)'
    );
    expect(view.filters).to.deep.equal({ twakeAccountStatus: DISABLED });

    container
      .querySelector<HTMLElement>('[data-filter-by="twakeAccountStatus"]')
      ?.focus();
    choose(container, 'twakeAccountStatus', ACTIVE);
    expect(rows(container)).to.deep.equal(['ada', 'carol', 'dave']);
    // The select drawn anew keeps the focus.
    expect(document.activeElement?.getAttribute('data-filter-by')).to.equal(
      'twakeAccountStatus'
    );
    choose(container, 'twakeAccountStatus', '');
    expect(rows(container)).to.have.length(5);
    expect(view.filters).to.deep.equal({});
    choose(container, 'twakeAccountStatus', ACTIVE);

    // Back to every row.
    container.querySelector<HTMLElement>('[data-clear-filters]')?.click();
    expect(rows(container)).to.have.length(5);
    expect(container.querySelector('[data-clear-filters]')).to.equal(null);
    expect(view.filters).to.deep.equal({});
  });

  it('should filter what a search found', async () => {
    const { container, asked } = await drawn({
      view: { search: 'Engineering', filters: { twakeAccountStatus: ACTIVE } },
      // The server's search, as it would answer it.
      entries: {
        carol: accounts.carol,
        dave: accounts.dave,
        frank: accounts.frank,
      },
    });
    expect(asked).to.deep.equal(['Engineering']);
    expect(rows(container)).to.deep.equal(['carol', 'dave']);
  });

  it('should say when no row passes the filters', async () => {
    const { container } = await drawn({
      entries: { carol: accounts.carol },
    });
    choose(container, 'twakeAccountStatus', DISABLED);
    expect(container.querySelector('.dc-empty')?.textContent).to.equal(
      'No entry matches these filters'
    );
    // Clear filters stays offered.
    expect(container.querySelector('[data-clear-filters]')).to.not.equal(null);
  });

  it('should filter by organization, with or without the sub-organizations', async () => {
    const { container, view } = await drawn();
    const input = container.querySelector<HTMLInputElement>(
      '[data-filter-organization]'
    );
    expect(input?.getAttribute('aria-label')).to.equal(
      input?.closest('label')?.querySelector('span')?.textContent
    );
    expect(input?.getAttribute('aria-label')).to.not.equal('');
    // The organizations read are offered, and those above them.
    expect(
      Array.from(container.querySelectorAll('datalist option')).map(option =>
        option.getAttribute('value')
      )
    ).to.deep.equal([
      'Engineering',
      'Engineering / Backend',
      'Human Resources',
      'Sales',
    ]);
    expect(input?.getAttribute('list')).to.equal('dc-list-organizations');
    // Named after the link's label, as the export names it.
    expect(input?.closest('label')?.textContent).to.include(
      'Twake Department Link'
    );

    organization(container, 'engineering');
    expect(rows(container)).to.deep.equal(['carol', 'dave', 'frank']);
    const subtree = container.querySelector<HTMLInputElement>(
      '[data-filter-subtree]'
    );
    expect(subtree?.checked).to.equal(true);
    if (!subtree) throw new Error('no box');
    subtree.checked = false;
    subtree.dispatchEvent(new Event('change', { bubbles: true }));
    expect(rows(container)).to.deep.equal(['carol']);
    expect(view.under).to.equal('engineering');
    expect(view.subOrganizations).to.equal(false);
  });

  it('should keep the organization filtered by while a name is searched', async () => {
    const { container, view } = await drawn({
      view: { under: 'Engineering' },
    });
    const search = container.querySelector<HTMLInputElement>('[data-search]');
    if (!search) throw new Error('no search');
    search.value = 'dave';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(view.under).to.equal('Engineering');
  });

  it('should read the branch again when the organization a card opened its list on changes', async () => {
    // The organization's card searches its path and cuts the list to it.
    const { container, asked, view } = await drawn({
      listable: false,
      view: {
        search: 'Sales',
        searchAttribute: 'twakeDepartmentPath',
        under: 'Sales',
      },
    });
    expect(asked).to.deep.equal(['Sales']);
    expect(rows(container)).to.deep.equal(['sophie']);
    organization(container, 'Engineering');
    await until(() => asked.length === 2);
    expect(asked[1]).to.equal('');
    await until(() => rows(container).length === 3);
    expect(view.search).to.equal('');
  });

  it('should drop the card’s organization the same way from its field and from Clear filters', async () => {
    /** The list a card opened, its organization then left one way. */
    const left = async (
      leave: (container: HTMLElement) => void
    ): Promise<{ asked: string[]; shown: string[]; view: ListView }> => {
      const { container, asked, view } = await drawn({
        view: {
          search: 'Sales',
          searchAttribute: 'twakeDepartmentPath',
          under: 'Sales',
        },
      });
      expect(rows(container)).to.deep.equal(['sophie']);
      leave(container);
      await until(() => asked.length === 2 && rows(container).length === 5);
      return { asked, shown: rows(container), view };
    };
    const emptied = await left(container => organization(container, ''));
    const cleared = await left(container =>
      container.querySelector<HTMLElement>('[data-clear-filters]')?.click()
    );
    expect(emptied.asked).to.deep.equal(['Sales', '']);
    expect(cleared).to.deep.equal(emptied);
    expect(cleared.view.search).to.equal('');
    expect(cleared.view.under).to.equal(undefined);
  });

  it('should not send a search shorter than three characters for an organization filtered by', async () => {
    // "j" in Every field, Engineering kept: no one-letter search.
    const calls: [string, boolean | undefined][] = [];
    const listed = (listable: boolean, view: ListView) =>
      drawn({
        listable,
        view,
        load: (search, _attribute, cut) => {
          calls.push([search, cut]);
          return Promise.resolve({ entries: accounts, truncated: false });
        },
      });
    const guarded = await listed(false, {
      search: 'j',
      under: 'Engineering',
    });
    // A large branch asks for a search, as without the filter.
    expect(calls).to.deep.equal([]);
    expect(guarded.container.querySelector('[data-list-all]')).to.not.equal(
      null
    );
    // A branch listed whole is read whole, the letter not sent as a search.
    const whole = await listed(true, { search: 'j', under: 'Engineering' });
    expect(calls).to.deep.equal([['j', false]]);
    expect(rows(whole.container)).to.deep.equal(['carol', 'dave', 'frank']);
    // The path of a card's organization is searched whatever its length.
    calls.length = 0;
    await listed(false, {
      search: 'IT',
      searchAttribute: 'twakeDepartmentPath',
      under: 'IT',
    });
    expect(calls).to.deep.equal([['IT', true]]);
  });

  it('should read the branch as List without searching does when a filter is chosen with nothing typed', async () => {
    const { container, asked, view } = await drawn({ listable: false });
    // A large branch asks for a search first, the filters already offered.
    expect(asked).to.deep.equal([]);
    expect(container.querySelector('[data-list-all]')).to.not.equal(null);
    choose(container, 'twakeAccountStatus', DISABLED);
    await until(() => rows(container).length > 0);
    expect(asked).to.deep.equal(['']);
    expect(rows(container)).to.deep.equal(['frank', 'sophie']);
    expect(view.listEverything).to.equal(true);
  });

  it('should say the sort and the filters apply to the entries read when the server left some out', async () => {
    const { container } = await drawn({}, true);
    const notice = (): string | null | undefined =>
      container.querySelector('.dc-list-notice')?.textContent;
    // Nothing filtered out: what is shown is what was read.
    expect(notice()).to.equal(
      'Only 5 entries are shown; there are more. Search to find the others. Sorting and filters apply to the first 5 entries read.'
    );
    // Filtered, two of the five are shown: only what the filters apply to.
    choose(container, 'twakeAccountStatus', DISABLED);
    expect(notice()).to.equal(
      'Sorting and filters apply to the first 5 entries read.'
    );
    sortBy(container, 'cn');
    expect(rows(container)).to.deep.equal(['frank', 'sophie']);
    // In French too.
    const fr = await drawn({ translator: new Translator('fr') }, true);
    expect(
      fr.container.querySelector('.dc-list-notice')?.textContent
    ).to.include(
      'Le tri et les filtres ne portent que sur les 5 premières entrées lues.'
    );
    // Not when the answer is whole.
    const whole = await drawn();
    expect(whole.container.querySelector('.dc-list-notice')).to.equal(null);
  });

  it('should export the rows shown, in their order, and the selection in it', async () => {
    const { container } = await drawn();
    choose(container, 'twakeAccountStatus', DISABLED);
    sortBy(container, 'cn');
    sortBy(container, 'cn');
    expect(container.querySelector('[data-export-menu]')?.textContent).to.equal(
      'Export all (2)'
    );
    container.querySelector<HTMLElement>('[data-export-menu]')?.click();
    const all = await saved(() =>
      container.querySelector<HTMLElement>('[data-export-all="shown"]')?.click()
    );
    expect(parseCsv(all).rows.map(row => row[0])).to.deep.equal([
      'sophie',
      'frank',
    ]);

    // The header's box ticks the rows shown, the selection exported in the
    // list's order.
    const header =
      container.querySelector<HTMLInputElement>('[data-select-all]');
    if (!header) throw new Error('no header box');
    header.checked = true;
    header.dispatchEvent(new Event('change', { bubbles: true }));
    expect(
      Array.from(
        container.querySelectorAll<HTMLInputElement>('[data-select]:checked')
      ).map(box => box.dataset.select)
    ).to.deep.equal(['sophie', 'frank']);
    const selection = await saved(() =>
      container.querySelector<HTMLElement>('[data-export]')?.click()
    );
    expect(parseCsv(selection).rows.map(row => row[0])).to.deep.equal([
      'sophie',
      'frank',
    ]);
  });

  it('should drop from the selection the rows a filter hides', async () => {
    const acted: string[][] = [];
    const { container } = await drawn({
      bulkActions: [
        {
          label: 'Act',
          run: selected => {
            acted.push(selected.map(([id]) => id));
            return Promise.resolve(false);
          },
        },
      ],
    });
    const header =
      container.querySelector<HTMLInputElement>('[data-select-all]');
    if (!header) throw new Error('no header box');
    header.checked = true;
    header.dispatchEvent(new Event('change', { bubbles: true }));
    choose(container, 'twakeAccountStatus', DISABLED);
    expect(container.querySelector('.dc-bulk')?.textContent).to.include(
      '2 selected'
    );
    container.querySelector<HTMLElement>('[data-bulk-action="0"]')?.click();
    await until(() => acted.length === 1);
    expect(acted[0]).to.deep.equal(['frank', 'sophie']);
  });

  it('should offer the type filters of a group from the values read, and no state', async () => {
    const typed: EntityDescriptor = {
      ...twakeGroups,
      organizationPath: undefined,
      schema: {
        attributes: {
          ...twakeGroups.schema.attributes,
          twakeMailboxType: { type: 'pointer', role: 'mailboxType' },
        },
      },
    };
    const types: Record<string, string> = {
      'cn=teamMailbox': 'Shared mailbox',
      'cn=group': 'Group',
    };
    const { container } = await drawn({
      entity: typed,
      pointerLabel: dn => types[dn],
      entries: {
        staff: { cn: 'staff', twakeMailboxType: 'cn=group' },
        'sales-team': { cn: 'sales-team', twakeMailboxType: 'cn=teamMailbox' },
      },
    });
    expect(container.querySelector('[data-filter-organization]')).to.equal(
      null
    );
    expect(
      Array.from(container.querySelectorAll('[data-filter-by] option')).map(
        option => option.textContent
      )
    ).to.deep.equal(['All', 'Group', 'Shared mailbox']);
    choose(container, 'twakeMailboxType', 'cn=teamMailbox');
    expect(rows(container)).to.deep.equal(['sales-team']);
  });

  it('should draw no filters for an entity with nothing to filter by, nor sort an import', async () => {
    const { container } = await drawn({
      entity: groups,
      entries: { staff: { cn: 'staff' } },
    });
    expect(container.querySelector('.dc-list-filters')).to.equal(null);
    const imported = await drawn({
      view: { imported: { ids: ['carol', 'ada'] } },
      read: id => Promise.resolve(accounts[id]),
    });
    expect(imported.container.querySelector('[data-sort]')).to.equal(null);
    expect(imported.container.querySelector('.dc-list-filters')).to.equal(null);
    expect(rows(imported.container)).to.deep.equal(['ada', 'carol']);
  });
});
