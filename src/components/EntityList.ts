/**
 * Table of entries, with one search box, paging and bulk actions.
 *
 * The columns are chosen from the schema's semantic roles, not from a
 * hardcoded list, so the table of an entity the deployment adds is readable
 * without a change here.
 *
 * A branch with tens of thousands of entries cannot be listed whole: below
 * `SEARCH_MINIMUM` characters the table says what to type instead of
 * pretending to load. The page size is remembered, because being handed ten
 * rows out of twelve thousand on every visit is not a default anyone chose.
 *
 * @module twake-directory-manager/components/EntityList
 */

import { csvCell } from '../csv';
import {
  downloadCsv,
  exportColumns,
  exportFileName,
  listCsv,
  type ExportContext,
  type ExportScope,
} from '../listExport';
import type { Translator } from '../i18n';
import { hasRole, tooBroad } from '../api/ConsoleApiClient';
import {
  GENERIC_FAILURE,
  accountState,
  attributeLabel,
  displayValue,
  entryValue,
  isNamedValue,
  ownValueLabel,
  searchableAttributes,
  stateMarkup,
} from '../format';
import type {
  EntityDescriptor,
  Entry,
  EntryList,
  SchemaAttribute,
} from '../types';
import { background, type Reporter } from '../shared/background';
import { rememberPageSize, storedPageSize } from '../console/settings';
import { hoverless, selectorValue } from '../shared/dom';
import { html, render, type SafeHtml } from '../shared/html';
import type { Announce } from '../ui/announce';
import { bindMenu } from '../ui/menu';
import { searchBox } from '../ui/search';
import { dataTable } from '../ui/table';
import {
  filterAttributes,
  filterBarMarkup,
  filterChoices,
  kept,
  organizationChoices,
} from './listFilters';
import { nextSort, sortKey, sortRows, type ListSort } from './listSort';

// Kept importable from here, where it was first defined.
export { csvCell };

/** Characters required before a search is issued. */
export const SEARCH_MINIMUM = 3;

/**
 * Most entries a list asks the server for, filtered or not.
 *
 * The directory refuses a search matching more than its own size limit —
 * ten thousand entries where this was first seen — and ldap-rest turned that
 * refusal into a failure of the whole list: "List everything" on the accounts
 * of a large directory, or a search as loose as "demo", showed "Internal
 * Server Error" and nothing else. With a server that honours `limit`, asking
 * for fewer turns that into a thousand entries and a notice that there are
 * more — and a thousand rows is already more than anyone pages through rather
 * than searches.
 */
export const LIST_LIMIT = 1000;

/**
 * What to say about a list, or a search, that could not be loaded.
 *
 * The server's own message is usually the most useful one, and is kept.
 * Not for a `403`, worded for an API client ("Token does not have
 * permission on this branch"): the reader is told plainly they may not see
 * these entries. Nor for the failures a search too broad for the directory
 * ends in (see `tooBroad`): `422` is ldap-rest saying so, with wording meant
 * for an API client, and `502` or `504` is a proxy giving up on the unbounded
 * search before the server did. Those two can have other causes, hence the
 * hedged wording. A `500` is the server's own failure, and says so in the
 * interface language rather than as "Internal Server Error", which an
 * administrator cannot act on; a `500` that does name its cause keeps it,
 * after those words, so that it stays diagnosable.
 *
 * @param err what the request threw
 * @param translator translator of the interface
 * @returns the message to show
 */
export function listFailure(err: unknown, translator: Translator): string {
  const status = (err as { status?: number } | null)?.status;
  const message = err instanceof Error ? err.message : String(err);
  if (status === 403) return translator.t('list.refused');
  if (!tooBroad(err) && status !== 500) return message;
  if (status === 422) return translator.t('list.tooMany');
  if (tooBroad(err)) return translator.t('list.failed');
  const cause = message.trim();
  return GENERIC_FAILURE.test(cause)
    ? translator.t('list.error')
    : `${translator.t('list.error')} (${cause})`;
}

/**
 * Read what a loader answered: the entries and whether the server left some
 * out, or — from a loader written before the flag existed — the plain map,
 * which says nothing was left out.
 *
 * Told apart by `truncated` being a boolean: in a map keyed by identifier
 * every value is an entry, so even an entry named `truncated` is an object.
 *
 * @param answer what `load` resolved to
 * @returns the entries and the flag
 */
function asEntryList(answer: Record<string, Entry> | EntryList): EntryList {
  const list = answer as Partial<EntryList>;
  if (typeof list.truncated === 'boolean' && list.entries)
    return answer as EntryList;
  return { entries: answer as Record<string, Entry>, truncated: false };
}

/**
 * The search scope meaning "every field worth searching" rather than one.
 *
 * Not an attribute name — `*` cannot be one — so it never collides with the
 * schema's own names in the selector.
 */
export const SEARCH_ANYWHERE = '*';

export const PAGE_SIZES = [25, 50, 100, 200];

/**
 * The entries an import has just created, shown in the list in place of a
 * search until the reader goes back to it.
 */
export interface ImportedView {
  /**
   * Their identifiers, less those found gone since. Only the pages shown
   * are read, so the count may include an entry of another page deleted
   * meanwhile
   */
  ids: string[];
  /** The page of them the reader is on; the search keeps its own */
  page?: number;
}

/**
 * Where the reader left a list: what they searched, in which field, whether
 * they asked for the whole branch, the page they were on, the entries they
 * ticked, and how they sorted and filtered the rows (#409).
 */
export interface ListView {
  search?: string;
  searchAttribute?: string;
  listEverything?: boolean;
  page?: number;
  /** The entries ticked, as the list was drawn again */
  selected?: string[];
  /** The entries of the last import, when the list shows them */
  imported?: ImportedView;
  /**
   * The department path the list is cut to, itself and what lies under it:
   * a search of the path matches a substring, and "Sales" found Presales.
   * The organization filter
   */
  under?: string;
  /** Whether the cut keeps what lies under the department; it does unless false */
  subOrganizations?: boolean;
  /** The column the rows are sorted by, kept from one search to the next */
  sort?: ListSort;
  /** The value chosen in each filter, by attribute */
  filters?: Record<string, string>;
}

export interface ListOptions {
  entity: EntityDescriptor;
  translator: Translator;
  /** The list's title in the interface's language ("Users"), which names the search and the table; the entity's plural name when absent */
  title?: string;
  /**
   * Told of a failure in work the component starts without waiting for it
   * (see `background`); the console's own reporter, or the log when absent
   */
  report?: Reporter;
  /**
   * Says to a screen reader what a load brought (the range shown, or that
   * nothing matched) and how many rows are selected; the frame's announcer
   */
  announce?: Announce;
  /**
   * Fetch the entries; `search` is already known to be long enough. An
   * `EntryList` also says whether the server left entries out; a plain map,
   * as before it existed, means it did not.
   */
  load(
    search: string,
    attribute: string,
    cut?: boolean
  ): Promise<Record<string, Entry> | EntryList>;
  /** What separates the organizations of a department path: ` / ` */
  pathSeparator?: string;
  /** Top of the organization tree, whose own name an export's path leaves out */
  organizationRoot?: string;
  /** Whether the branch is small enough to show without a search */
  listable: boolean;
  onOpen(id: string): void;
  /**
   * Delete the selection once asked, the entries themselves as well as their
   * identifiers: the caller keeps only those its rights allow and says how
   * many it left out; resolves to whether any entry went
   */
  onDelete(selected: [string, Entry][]): Promise<boolean>;
  canDelete: boolean;
  /**
   * What the selection may be given at once besides an export and a
   * deletion: Add to a group…, Change state…. Each resolves to whether it
   * changed anything, the list then read again and the selection cleared.
   */
  bulkActions?: {
    label: string;
    run(selected: [string, Entry][]): Promise<boolean>;
  }[];
  /** Readable name of the entry a pointer lands on, when its schema has one */
  pointerLabel?: (dn: string) => string | undefined;
  /**
   * Read one entry, for the entries of an import: the create endpoint
   * answers little more than the identifier. Without it, the identifier is
   * all their rows show
   */
  read?: (id: string) => Promise<Entry>;
  /**
   * Where the reader left this list last time. The list starts from it and
   * keeps it up to date as they search and page, so a list drawn again —
   * Back from a card — opens where it was left rather than empty
   */
  view?: ListView;
}

/** Entries of an import read at once. */
const READ_CONCURRENCY = 4;

/** Controls a repaint must not steal the caret from. */
/**
 * The controls a repaint replaces, told apart by what survives it: the
 * focus, and the caret of a text field, are put back on the new one. A row's
 * box and a bulk action are named by their data (see `selectorOf`).
 */
const KEPT_FOCUS = [
  '[data-search]',
  '[data-search-attribute]',
  '[data-select-all]',
  '[data-page-size]',
  '[data-page="1"]',
  '[data-page="-1"]',
  '[data-export]',
  '[data-export-menu]',
  '[data-delete-selected]',
  '[data-list-all]',
  '[data-leave-imported]',
  '[data-filter-organization]',
  '[data-filter-subtree]',
  '[data-clear-filters]',
  '.dc-empty',
  '.dc-count',
];

interface FocusState {
  selector: string;
  start: number | null;
  end: number | null;
}

/** Read an entry value as a display string. */
function text(value: unknown): string {
  if (value === undefined || value === null) return '';
  return Array.isArray(value) ? value.join(', ') : String(value);
}

export class EntityList {
  private readonly options: ListOptions;
  private readonly columns: string[];
  private root: HTMLElement | null = null;
  /** The entries read, before the filters */
  private received: [string, Entry][] = [];
  /** The entries shown, filtered and sorted, all pages */
  private entries: [string, Entry][] = [];
  private selected = new Set<string>();
  /** A bulk action open: another is not started over it */
  private bulkRunning = false;
  private search = '';
  private searchAttribute: string;
  private page = 0;
  private pageSize = storedPageSize(PAGE_SIZES) ?? PAGE_SIZES[0];
  private loading = false;
  private loaded = false;
  private error: string | null = null;
  /** Whether the server left entries out of the last answer */
  private truncated = false;
  /** Set when the reader asked for the whole branch despite the guard */
  private listEverything = false;
  /** The entries of the last import, shown in place of a search */
  private imported: ImportedView | undefined;
  /** See {@link ListView.under} */
  private under: string | undefined;
  /** See {@link ListView.subOrganizations} */
  private subOrganizations: boolean;
  /** See {@link ListView.sort}; by identifier when none */
  private sort: ListSort | undefined;
  /** See {@link ListView.filters} */
  private filters: Record<string, string>;
  /** The page the search was on, while the import's entries are shown */
  private searchPage = 0;
  /** The entries of the import read since this list was drawn */
  private readonly importedRead = new Map<string, Entry>();
  /**
   * Which load is the current one. A search is debounced, not serialised, so
   * two requests are in flight whenever the operator keeps typing — and the
   * one that answers last is not the one that was asked last. Every load
   * takes a ticket and drops its answer if another was issued meanwhile.
   */
  private generation = 0;
  /**
   * The pending debounce. It used to be a local of `bind()`, and `bind()` runs
   * again on every repaint — so the timer a keystroke had set was forgotten
   * rather than cleared, and fired anyway. Typing eight characters issued
   * eight searches instead of one.
   */
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: ListOptions) {
    this.options = options;
    this.columns = EntityList.chooseColumns(options.entity);
    this.selected = new Set(options.view?.selected ?? []);
    // Searching everywhere is the default: someone looking for a person by
    // surname should not have to know which attribute holds it first.
    this.searchAttribute = options.view?.searchAttribute ?? SEARCH_ANYWHERE;
    this.search = options.view?.search ?? '';
    this.listEverything = options.view?.listEverything ?? false;
    this.page = options.view?.page ?? 0;
    this.under = options.view?.under;
    this.subOrganizations = options.view?.subOrganizations ?? true;
    this.sort = options.view?.sort;
    this.filters = { ...options.view?.filters };
    this.imported = options.view?.imported;
    if (this.imported) {
      this.searchPage = this.page;
      this.page = this.imported.page ?? 0;
    }
  }

  /**
   * Columns worth showing: the identifier first, then the attributes whose
   * role makes them the ones an administrator scans a list for — a name, an
   * address, the organization an entry belongs to.
   *
   * @param entity entity being listed
   * @returns attribute names, in display order
   */
  static chooseColumns(entity: EntityDescriptor): string[] {
    const attributes = entity.schema.attributes;
    const wanted = [
      'employeeId',
      'displayName',
      'primaryEmail',
      'organizationPath',
      'writePolicy',
      'accountStatus',
    ];
    const columns = [entity.mainAttribute];
    for (const role of wanted) {
      for (const [name, attr] of Object.entries(attributes)) {
        if (columns.includes(name)) continue;
        if (hasRole(attr, role)) columns.push(name);
      }
    }
    // A schema that declares no role at all still deserves a usable table.
    if (columns.length === 1) {
      for (const [name, attr] of Object.entries(attributes)) {
        if (columns.length >= 5) break;
        if (name === 'objectClass' || attr.type === 'array') continue;
        if (!columns.includes(name)) columns.push(name);
      }
    }
    return columns;
  }

  /** Attributes a search can be run against: the visible, single-valued ones. */
  /**
   * The term to search for: what was typed, without the spaces around it.
   *
   * `this.search` holds the box's contents exactly, because the box is
   * redrawn from it — trimming on the way in deleted the space the operator
   * had just typed between a first name and a surname, as soon as the
   * debounce repainted. Only the question "is this long enough, and what do
   * I send" wants it trimmed.
   */
  private get query(): string {
    return this.search.trim();
  }

  /**
   * The attribute, or attributes, the search is sent against.
   *
   * @returns one name, or the comma-separated list the endpoint joins with `|`
   */
  private get searchScope(): string {
    if (this.searchAttribute !== SEARCH_ANYWHERE) return this.searchAttribute;
    // A name typed in every field is no department: "Sales" found its staff.
    const path = this.options.entity.organizationPath;
    return this.searchableAttributes()
      .map(([name]) => name)
      .filter(name => name !== path)
      .join(',');
  }

  /** The attributes searched together, under "Every field". */
  private searchableAttributes(): [string, SchemaAttribute][] {
    return searchableAttributes(this.options.entity);
  }

  /**
   * The attributes offered in the scope selector: those, and the department
   * path, which a list shows and a name search should not match — "Sales"
   * in every field found every account of the department.
   */
  private scopeAttributes(): [string, SchemaAttribute][] {
    const offered = this.searchableAttributes();
    const path = this.options.entity.organizationPath;
    const attr = path ? this.options.entity.schema.attributes[path] : undefined;
    return path && attr && !offered.some(([name]) => name === path)
      ? [...offered, [path, attr]]
      : offered;
  }

  /**
   * Render into a container and load what can be loaded.
   *
   * @param container element to fill
   */
  async render(container: HTMLElement): Promise<void> {
    this.root = container;
    this.draw();
    // A search left typed is run again, and the page it was left on kept.
    if ((this.imported || this.reads()) && !this.loaded)
      await this.reload(true, true);
  }

  /** Whether the branch may be shown without a search. */
  private listable(): boolean {
    return this.options.listable || this.listEverything;
  }

  /** Whether there is anything to read: else the list asks for a search. */
  private reads(): boolean {
    return (
      this.listable() ||
      this.searchesCut() ||
      this.query.length >= SEARCH_MINIMUM
    );
  }

  /**
   * Whether the search is the path of the department the list is cut to,
   * as an organization's card opens it: searched whatever its length ("IT").
   * Any other search shorter than `SEARCH_MINIMUM` is not sent, the
   * organization filtered by or not.
   */
  private searchesCut(): boolean {
    return (
      this.under !== undefined &&
      this.searchAttribute === this.options.entity.organizationPath &&
      this.query.length > 0
    );
  }

  /** Whether a filter leaves rows out: the department's cut is one. */
  private filtering(): boolean {
    return (
      !this.imported &&
      (this.under !== undefined || Object.keys(this.filters).length > 0)
    );
  }

  /** Filter and sort the entries read into those shown. */
  private arrange(): void {
    const { entity, translator, pathSeparator } = this.options;
    const filter = {
      values: this.filters,
      under: this.under,
      subOrganizations: this.subOrganizations,
      path: entity.organizationPath,
      separator: pathSeparator ?? ' / ',
    };
    this.entries = sortRows(
      this.received.filter(([, entry]) => kept(entry, filter)),
      this.sort,
      this.columns[0],
      (entry, column) => {
        const value = entryValue(entry, column);
        return sortKey(
          entity.schema.attributes[column],
          String((Array.isArray(value) ? value[0] : value) ?? ''),
          this.shownText(entry, column)
        );
      },
      translator.language
    );
  }

  /**
   * Fetch the entries matching the current search.
   *
   * @param keepPage stay on the current page, as far as the answer reaches,
   *   rather than go back to the first
   * @param keepSelection keep the rows ticked, for a list drawn again in the
   *   same place
   */
  private async reload(keepPage = false, keepSelection = false): Promise<void> {
    const generation = ++this.generation;
    if (this.imported)
      return this.reloadImported(generation, keepPage, keepSelection);
    if (!this.reads()) {
      this.received = [];
      this.entries = [];
      this.truncated = false;
      this.loaded = false;
      this.draw();
      return;
    }
    this.loading = true;
    this.error = null;
    this.draw();
    try {
      const list = asEntryList(
        await this.options.load(
          this.query,
          this.searchScope,
          this.searchesCut()
        )
      );
      if (generation !== this.generation) return;
      this.received = Object.entries(list.entries);
      this.arrange();
      this.truncated = list.truncated;
      this.loaded = true;
      const last = Math.max(
        0,
        Math.ceil(this.entries.length / this.pageSize) - 1
      );
      this.page = keepPage ? Math.min(this.page, last) : 0;
      if (keepSelection) this.pruneSelection();
      else this.selected.clear();
    } catch (err) {
      if (generation !== this.generation) return;
      this.error = listFailure(err, this.options.translator);
      this.received = [];
      this.entries = [];
      this.truncated = false;
    } finally {
      // Nor drawn, nor said, once the page moved on: the request of a list
      // left behind resolves into a page that is no longer its own.
      if (generation === this.generation && this.root?.isConnected !== false) {
        this.loading = false;
        this.draw();
        this.announceLoaded();
      }
    }
  }

  /**
   * Said to a screen reader once a load completes or a page turns, as the
   * eye reads it at once: the range shown, or that nothing matched. Not on
   * each keystroke: a load follows the debounce.
   */
  private announceLoaded(): void {
    const { announce } = this.options;
    if (!announce) return;
    if (this.error) {
      announce(this.error);
      return;
    }
    if (this.entries.length === 0) {
      announce(this.emptyMessage());
      return;
    }
    const total = this.entries.length;
    const from = this.page * this.pageSize;
    const count = this.countText(from, Math.min(from + this.pageSize, total));
    announce(this.truncated ? `${this.truncatedText()} ${count}` : count);
  }

  /**
   * What the count says: the range shown, and what the filters left it
   * from when they left rows out.
   *
   * @param from the index of the first row shown
   * @param to the index after the last
   */
  private countText(from: number, to: number): string {
    const { translator } = this.options;
    const count = translator.t('list.count', {
      from: from + 1,
      to,
      total: this.entries.length,
    });
    return this.entries.length < this.received.length
      ? `${count} ${translator.t('list.filteredFrom', {
          count: this.received.length,
        })}`
      : count;
  }

  /**
   * What is said of an answer the server cut: what was received, not what
   * was asked (a server may cap lower than the console asked), and that
   * the sort and the filters apply to it alone. Cut to a department, a
   * search finds no more of it, and that is said instead.
   */
  private truncatedText(): string {
    const { translator } = this.options;
    const count = this.received.length;
    const applies = translator.t('list.truncatedApplies', { count });
    if (this.under !== undefined)
      return `${translator.t('list.cutTruncated', { path: this.under })} ${applies}`;
    // Filtered, fewer than the entries read are shown: that is said alone.
    return this.entries.length < count
      ? applies
      : `${translator.t('list.truncated', { count })} ${applies}`;
  }

  /** What an empty list says, as shown and to a screen reader. */
  private emptyMessage(): string {
    const { translator } = this.options;
    // Nobody of the department in what the server kept is no proof that
    // nobody is in it.
    if (this.under !== undefined && this.truncated)
      return translator.t('list.cutTruncated', { path: this.under });
    if (this.filtering() && this.received.length)
      return translator.t('list.noFilterMatch');
    return translator.t(this.query ? 'list.noMatch' : 'list.empty');
  }

  /** Said to a screen reader when the selection changes. */
  private announceSelection(): void {
    const { translator, announce } = this.options;
    announce?.(
      this.selected.size
        ? translator.t('list.selected', { count: this.selected.size })
        : translator.t('list.selectionCleared')
    );
  }

  /**
   * Show the entries of the last import, from their identifiers: what the
   * create endpoint answered holds little more. They are sorted and paged by
   * identifier, and read afresh — once per list drawn, so a change made on a
   * card shows — page by page: an import of thousands of rows is not read
   * whole to show its first 25.
   */
  private async reloadImported(
    generation: number,
    keepPage: boolean,
    keepSelection: boolean
  ): Promise<void> {
    const imported = this.imported as ImportedView;
    imported.ids = [...new Set(imported.ids)].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );
    this.importedRead.clear();
    if (!keepSelection) this.selected.clear();
    if (!keepPage) this.page = 0;
    await this.showImported(generation);
  }

  /**
   * Read the entries of the page shown that are not read yet, and draw it.
   * One gone since, or out of the reader's reach, is left out, and the page
   * filled from the next; with none left, the list goes back to its search.
   *
   * @param generation the load this is part of; a new one when paging
   */
  private async showImported(generation = ++this.generation): Promise<void> {
    const imported = this.imported as ImportedView;
    const { read } = this.options;
    const { mainAttribute } = this.options.entity;
    this.error = null;
    this.truncated = false;
    for (;;) {
      const last = Math.max(
        0,
        Math.ceil(imported.ids.length / this.pageSize) - 1
      );
      this.page = Math.min(this.page, last);
      const from = this.page * this.pageSize;
      const queue = imported.ids
        .slice(from, from + this.pageSize)
        .filter(id => !this.importedRead.has(id));
      if (!queue.length) break;
      this.loading = true;
      this.draw();
      const gone = new Set<string>();
      let failed = false;
      try {
        await Promise.all(
          Array.from(
            { length: Math.min(READ_CONCURRENCY, queue.length) },
            async () => {
              // A failure ends the reading: the others stop taking entries
              // rather than send requests nobody will read the answer to.
              for (
                let id = queue.shift();
                id !== undefined && !failed;
                id = queue.shift()
              ) {
                try {
                  this.importedRead.set(
                    id,
                    read ? await read(id) : { [mainAttribute]: id }
                  );
                } catch (err) {
                  // Gone, or refused as a card is: left out, not a failure
                  const status = (err as { status?: number } | null)?.status;
                  if (status === 404 || status === 403) {
                    gone.add(id);
                    continue;
                  }
                  failed = true;
                  throw err;
                }
              }
            }
          )
        );
      } catch (err) {
        if (generation !== this.generation || this.root?.isConnected === false)
          return;
        this.error = listFailure(err, this.options.translator);
        this.loading = false;
        this.draw();
        this.announceLoaded();
        return;
      }
      if (generation !== this.generation) return;
      if (gone.size) imported.ids = imported.ids.filter(id => !gone.has(id));
      if (imported.ids.length === 0) {
        this.loading = false;
        return this.leaveImported();
      }
    }
    // Every identifier has its row, read or not: the page shown is read,
    // and a selection made on another page was read when it was shown.
    this.entries = imported.ids.map(id => [
      id,
      this.importedRead.get(id) ?? { [mainAttribute]: id },
    ]);
    this.loading = false;
    this.loaded = true;
    if (this.root?.isConnected === false) return;
    this.pruneSelection();
    this.draw();
    this.announceLoaded();
  }

  /** Draw the page now shown, reading it first for an import's entries. */
  private turnPage(): void {
    if (this.imported)
      background(
        () => this.showImported(),
        'showImported',
        this.options.report
      );
    else {
      this.draw();
      // A page turned while a load is on its way is said when it arrives.
      if (!this.loading) this.announceLoaded();
    }
  }

  /** Back from the entries of the last import to the list's search. */
  private async leaveImported(): Promise<void> {
    this.imported = undefined;
    if (this.options.view) delete this.options.view.imported;
    this.received = [];
    this.entries = [];
    this.loaded = false;
    this.page = this.searchPage;
    const reloading = this.reload(true);
    // The button pressed is gone with the view: the keyboard goes on from
    // the search box that took its place.
    this.root?.querySelector<HTMLInputElement>('[data-search]')?.focus();
    await reloading;
  }

  /** Repaint the whole table. */
  private draw(): void {
    const root = this.root;
    if (!root) return;
    const { translator } = this.options;
    // The repaint replaces the search box along with everything else, and the
    // box is where the operator's hands are: every keystroke past the
    // debounce threw the caret out of the field they were typing in. What was
    // focused, and where the caret sat in it, is put back afterwards.
    const focus = this.focusState();

    this.remember();

    const total = this.entries.length;
    const from = this.page * this.pageSize;
    const slice = this.entries.slice(from, from + this.pageSize);

    render(
      root,
      html`
      <div class="dc-list">
        <div class="dc-list-toolbar">
          ${
            this.imported
              ? html`<div class="dc-list-imported" data-imported>
                  <strong>${translator.t('list.imported', {
                    count: this.imported.ids.length,
                  })}</strong>
                  <button type="button" class="dc-button" data-leave-imported>${translator.t(
                    'list.backToSearch'
                  )}</button>
                </div>`
              : this.searchMarkup()
          }
          <div class="dc-bulk" ${this.selected.size ? '' : 'hidden'}>
            <span>${translator.t('list.selected', {
              count: this.selected.size,
            })}</span>
            <button type="button" class="dc-button" data-export>${translator.t(
              'list.export'
            )}</button>
            ${(this.options.bulkActions ?? []).map(
              (action, index) =>
                html`<button type="button" class="dc-button" data-bulk-action="${index}">${
                  action.label
                }</button>`
            )}
            ${
              this.options.canDelete
                ? html`<button type="button" class="dc-button dc-button-danger" data-delete-selected>${translator.t(
                    'list.deleteSelected'
                  )}</button>`
                : ''
            }
          </div>
        </div>
        ${this.imported ? '' : this.filtersMarkup()}
        ${this.bodyMarkup(slice)}
        ${this.footerMarkup(total, from, slice.length)}
      </div>`
    );

    this.bind();
    this.restoreFocus(focus);
    // Half a page selected has no markup: the box shows it as a property.
    const all = root.querySelector<HTMLInputElement>('[data-select-all]');
    if (all) {
      const picked = slice.filter(([id]) => this.selected.has(id)).length;
      all.indeterminate = picked > 0 && picked < slice.length;
    }
  }

  /** The search box and the field it searches in. */
  private searchMarkup(): SafeHtml {
    const { translator } = this.options;
    // A placeholder goes as soon as one types: the name stays.
    const searchLabel = translator.t('list.searchLabel', {
      entity: this.title,
    });
    return searchBox({
      data: 'search',
      name: searchLabel,
      placeholder: translator.t('list.search'),
      value: this.search,
      scope: {
        data: 'search-attribute',
        text: translator.t('list.searchIn'),
        name: translator.t('list.searchInLabel'),
        options: [
          {
            value: SEARCH_ANYWHERE,
            label: translator.t('list.searchAnywhere'),
            selected: this.searchAttribute === SEARCH_ANYWHERE,
          },
          ...this.scopeAttributes().map(([name, attr]) => ({
            value: name,
            label: attributeLabel(name, attr, translator.language),
            selected: name === this.searchAttribute,
          })),
        ],
      },
    });
  }

  /** The bar of filters, of the attributes the entity has (#409). */
  private filtersMarkup(): SafeHtml {
    const { entity, translator, pathSeparator } = this.options;
    const { attributes } = entity.schema;
    const link = entity.organizationLink ?? entity.organizationPath;
    return filterBarMarkup({
      translator,
      selects: filterAttributes(entity).map(name => ({
        name,
        label: attributeLabel(name, attributes[name], translator.language),
        chosen: this.filters[name],
        choices: filterChoices(
          entity,
          name,
          this.received,
          this.filters[name],
          value => this.named(name, value)
        ),
      })),
      organization:
        entity.organizationPath && link
          ? {
              label: attributeLabel(
                link,
                attributes[link],
                translator.language
              ),
              under: this.under,
              subOrganizations: this.subOrganizations,
              choices: organizationChoices(
                this.received,
                entity.organizationPath,
                pathSeparator ?? ' / '
              ),
            }
          : undefined,
      active: this.filtering(),
    });
  }

  /** Keep where the reader is, for the list drawn in this one's place. */
  private remember(): void {
    if (!this.options.view) return;
    Object.assign(this.options.view, {
      search: this.search,
      searchAttribute: this.searchAttribute,
      listEverything: this.listEverything,
      page: this.imported ? this.searchPage : this.page,
      under: this.under,
      subOrganizations: this.subOrganizations,
      sort: this.sort,
      filters: { ...this.filters },
      selected: [...this.selected],
    });
    if (this.imported) this.imported.page = this.page;
  }

  /** Drop from the selection the entries the list no longer holds. */
  private pruneSelection(): void {
    const held = new Set(this.entries.map(([id]) => id));
    for (const id of this.selected) if (!held.has(id)) this.selected.delete(id);
  }

  /**
   * What the operator is typing in, if anything, and where the caret sits.
   *
   * @returns the selector of the focused control and its selection
   */
  private focusState(): FocusState | null {
    const root = this.root;
    if (!root || typeof document === 'undefined') return null;
    const active = document.activeElement as HTMLInputElement | null;
    if (!active) return null;
    const selector = this.selectorOf(root, active);
    if (!selector) return null;
    return {
      selector,
      start: active.selectionStart ?? null,
      end: active.selectionEnd ?? null,
    };
  }

  /** What names the focused control once it is drawn anew, if anything. */
  private selectorOf(root: HTMLElement, active: HTMLElement): string | null {
    // Only what the list itself draws: the tree names its rows by the same
    // data, and is not this list's to move.
    if (root.contains?.(active) === false) return null;
    for (const selector of KEPT_FOCUS)
      if (root.querySelector(selector) === active) return selector;
    const { select, bulkAction, sort, filterBy } = (active.dataset ?? {}) as {
      select?: string;
      bulkAction?: string;
      sort?: string;
      filterBy?: string;
    };
    if (select !== undefined) return `[data-select="${selectorValue(select)}"]`;
    if (sort !== undefined) return `[data-sort="${selectorValue(sort)}"]`;
    if (filterBy !== undefined)
      return `[data-filter-by="${selectorValue(filterBy)}"]`;
    if (bulkAction !== undefined)
      return `[data-bulk-action="${selectorValue(bulkAction)}"]`;
    const row = active.closest?.<HTMLElement>('tr[data-id]');
    if (row?.dataset.id !== undefined && active.matches?.('.dc-row-link'))
      return `[data-id="${selectorValue(row.dataset.id)}"] .dc-row-link`;
    return null;
  }

  /**
   * Put the caret back where the repaint took it from.
   *
   * @param state what `focusState` saw before the repaint
   */
  private restoreFocus(state: FocusState | null): void {
    const root = this.root;
    if (!root || !state) return;
    const drawn = root.querySelector<HTMLInputElement>(state.selector);
    // Disabled, or hidden with the bulk bar, a control cannot take the focus.
    const takes =
      drawn &&
      !(drawn as HTMLElement & { disabled?: boolean }).disabled &&
      !drawn.closest?.('[hidden]');
    const target = takes ? drawn : this.focusInstead(root, state.selector);
    if (!target) return;
    target.focus();
    if (state.start !== null && typeof target.setSelectionRange === 'function')
      try {
        target.setSelectionRange(state.start, state.end ?? state.start);
      } catch {
        // A control whose type has no selection: focus alone is the point.
      }
  }

  /**
   * Where the focus goes when the control it was on is gone or disabled:
   * from a pager button at its end to the other one, else to the count;
   * from a bulk action, gone with the selection, to the header's box; from
   * List without searching, or a message, to the first row's name, else to
   * the message shown.
   */
  private focusInstead(
    root: HTMLElement,
    selector: string
  ): HTMLInputElement | null {
    const find = (query: string): HTMLInputElement | null =>
      root.querySelector<HTMLInputElement>(query);
    const message = (): HTMLInputElement | null => find('.dc-empty');
    // Clear filters, gone with the filters: the first of them.
    if (selector === '[data-clear-filters]')
      return find('[data-filter-by], [data-filter-organization]');
    if (selector.startsWith('[data-page=')) {
      const other = find(
        selector === '[data-page="1"]' ? '[data-page="-1"]' : '[data-page="1"]'
      );
      return other && !other.disabled
        ? other
        : (find('.dc-count') ?? message());
    }
    // A bulk action gone with the selection, a row's box gone with its row:
    // the header's box, else what the table left (a message).
    if (/^\[data-(export|bulk-action|delete-selected|select=)/.test(selector))
      return find('[data-select-all]') ?? message();
    if (
      selector === '[data-list-all]' ||
      selector === '.dc-empty' ||
      selector.endsWith(' .dc-row-link')
    )
      return find('.dc-row-link') ?? message();
    return message();
  }

  private bodyMarkup(slice: [string, Entry][]): SafeHtml {
    const { translator } = this.options;
    if (this.loading)
      return html`<p class="dc-empty" tabindex="-1">${translator.t('app.loading')}</p>`;
    if (this.error)
      return html`<p class="dc-empty dc-error-block" tabindex="-1">${this.error}</p>`;
    if (!this.imported && !this.reads())
      return html`<p class="dc-empty" tabindex="-1">${translator.t(
        'list.searchGuard',
        {
          count: SEARCH_MINIMUM,
        }
      )}<br /><button type="button" class="dc-button" data-list-all>${translator.t(
        'list.listEverything'
      )}</button></p>`;
    if (this.entries.length === 0)
      return html`<p class="dc-empty" tabindex="-1">${this.emptyMessage()}</p>`;

    // Checked when the whole page is, so that the next click clears the page
    // rather than selecting it once more.
    const whole =
      slice.length > 0 && slice.every(([id]) => this.selected.has(id));
    return html`
      ${
        this.truncated
          ? html`<p class="dc-list-notice">${this.truncatedText()}</p>`
          : ''
      }
      ${dataTable({
        name: this.title,
        columns: [
          {
            className: 'dc-checkbox-cell',
            heading: html`<input type="checkbox" data-select-all ${
              whole ? 'checked' : ''
            }
                  aria-label="${translator.t('list.selectAll')}" />`,
          },
          ...this.columns.map(name => this.heading(name)),
        ],
        rows: slice.map(([id, entry]) => this.rowMarkup(id, entry)),
      })}`;
  }

  /**
   * A column's heading: a button sorting the rows by it, ascending and then
   * descending, the order said by the heading's `aria-sort` (and its arrow,
   * drawn by the style sheet, out of the heading's text) (#409). The entries
   * of an import keep their order, and a plain heading.
   */
  private heading(name: string): {
    heading: SafeHtml | string;
    sort?: 'ascending' | 'descending';
  } {
    const { entity, translator } = this.options;
    const label = attributeLabel(
      name,
      entity.schema.attributes[name],
      translator.language
    );
    if (this.imported) return { heading: label };
    const { column, descending } = this.sort ?? { column: this.columns[0] };
    const sort =
      column !== name ? undefined : descending ? 'descending' : 'ascending';
    return {
      sort,
      heading: html`<button type="button" class="dc-sort" data-sort="${name}">${label}</button>`,
    };
  }

  /**
   * A value as the column shows it: a nomenclature's by its name, a pointer
   * by the name of what it lands on, a date or a size in the reader's way.
   */
  private named(name: string, value: string): string {
    const { entity, translator, pointerLabel } = this.options;
    return (
      ownValueLabel(entity, name, value, translator.language) ||
      displayValue(
        entity.schema.attributes[name],
        value,
        pointerLabel,
        translator.language
      )
    );
  }

  /** The values of an entry's attribute as the column shows them. */
  private shownText(entry: Entry, name: string): string {
    const value = entryValue(entry, name);
    return text(
      (Array.isArray(value) ? value : [value])
        .filter((v): v is string => v !== undefined)
        .map(v => this.named(name, String(v)))
    );
  }

  /** What the list is called, for the reader: its title, else the entity's plural name. */
  private get title(): string {
    return this.options.title || this.options.entity.pluralName;
  }

  private rowMarkup(id: string, entry: Entry): SafeHtml {
    const { translator, entity } = this.options;
    const shownText = (name: string): string => this.shownText(entry, name);
    // The box is named after the row, as its first column shows it: ten
    // boxes all called "Select this row" told nobody which account they
    // ticked.
    const first = this.columns[0];
    const rowName = (first && shownText(first)) || id;
    return html`
      <tr data-id="${id}">
        <td class="dc-checkbox-cell">
          <input type="checkbox" data-select="${id}"
            ${this.selected.has(id) ? 'checked' : ''}
            aria-label="${translator.t('list.selectNamed', {
              name: rowName,
            })}" />
        </td>
        ${this.columns.map((name, index) => {
          const value = entryValue(entry, name);
          const raw = text(value);
          const shown = shownText(name);
          const isPath = name === entity.organizationPath;
          const state =
            typeof value === 'string'
              ? accountState(entity, name, value)
              : undefined;
          // A touch screen has no hover: it reads the whole path rather than
          // the shortened one whose title holds it (#272).
          const content = isPath
            ? hoverless()
              ? html`<span class="dc-path-full">${shown}</span>`
              : html`<span class="dc-path-short">${EntityList.shortenPath(
                  shown
                )}</span>`
            : stateMarkup(state, shown);
          // The first column opens the entry: a link Tab reaches and Enter
          // follows, which the browser also opens in a new tab. The rest of
          // the row only stands in for it, for the mouse. The tooltip of a
          // state or of another pointer into reference data repeats its name,
          // not the DN the entry stores (#337, #373).
          const named = !!state || isNamedValue(entity, name);
          const title = named ? shown : raw;
          return html`<td${isPath ? html` class="dc-path"` : ''} title="${title}">${
            index === 0
              ? html`<a class="dc-row-link" href="${EntityList.entryHref(
                  entity,
                  id
                )}">${content.markup ? content : id}</a>`
              : content
          }</td>`;
        })}
      </tr>`;
  }

  /**
   * The address of an entry's card: the one `onOpen` goes to.
   *
   * @param entity the entity listed
   * @param id the entry's identifier
   */
  static entryHref(entity: EntityDescriptor, id: string): string {
    return `#/${entity.key}/${encodeURIComponent(id)}`;
  }

  /**
   * A deep organization path fills a column and tells the reader nothing. Keep
   * the root and the leaf, which is what identifies it, and leave the whole
   * path in the cell's title.
   *
   * @param path full path
   * @returns the shortened, escaped form
   */
  static shortenPath(path: string): SafeHtml {
    // Split on the separator alone and trim the pieces, rather than on
    // `/\s*\/\s*/`: that pattern scans the run of blanks before every
    // position, so a path made of blanks — and a path is whatever the
    // directory holds — costs the square of its length to cut up.
    const segments = path
      .split('/')
      .map(segment => segment.trim())
      .filter(Boolean);
    if (segments.length <= 2) return html`${path}`;
    return html`${segments[0]} / … / ${segments[segments.length - 1]}`;
  }

  /**
   * Export all (N), next to the count: a menu of the two files it can write,
   * and a word when the server left entries out. Not for the entries of an
   * import, of which only the pages shown are read; disabled while the
   * result is empty.
   */
  private exportMarkup(total: number): SafeHtml {
    const { translator } = this.options;
    if (this.imported || !this.loaded) return html``;
    const label = translator.t('list.exportAll', { count: total });
    if (total === 0)
      return html`<button type="button" class="dc-button" disabled>${label}</button>`;
    const item = (scope: ExportScope, key: string): SafeHtml =>
      html`<button type="button" role="menuitem" class="dc-menu-item" data-export-all="${scope}">${translator.t(
        key
      )}</button>`;
    // The note stands outside the menu itself, which holds only its items,
    // and the menu says it is described by it.
    return html`<div class="dc-menu dc-menu-up">
      <button type="button" class="dc-button" data-export-menu aria-haspopup="menu"
        aria-expanded="false" aria-controls="dc-export-all">${label}</button>
      <div class="dc-menu-list" id="dc-export-all" hidden>
        <div role="menu" ${this.truncated ? html`aria-describedby="dc-export-note"` : ''}>
          ${item('shown', 'list.exportShown')}
          ${item('all', 'list.exportFields')}
        </div>
        ${
          this.truncated
            ? html`<p class="dc-muted dc-menu-note" id="dc-export-note">${
                this.under !== undefined
                  ? translator.t('list.cutTruncated', { path: this.under })
                  : translator.t('list.exportTruncated', {
                      count: this.received.length,
                    })
              }</p>`
            : ''
        }
      </div>
    </div>`;
  }

  private footerMarkup(total: number, from: number, shown: number): SafeHtml {
    const { translator } = this.options;
    if (total === 0)
      return this.loaded && !this.imported
        ? html`<div class="dc-list-footer">${this.exportMarkup(0)}</div>`
        : html``;
    const pages = Math.ceil(total / this.pageSize);
    return html`
      <div class="dc-list-footer">
        <label class="dc-page-size">
          <span>${translator.t('list.perPage')}</span>
          <select class="dc-input" data-page-size>
            ${PAGE_SIZES.map(
              size =>
                html`<option value="${size}"${size === this.pageSize ? ' selected' : ''}>${size}</option>`
            )}
          </select>
        </label>
        <span class="dc-count" tabindex="-1">${this.countText(
          from,
          from + shown
        )}</span>
        ${this.exportMarkup(total)}
        <div class="dc-pager">
          <button type="button" class="dc-button" data-page="-1" ${
            this.page === 0 ? 'disabled' : ''
          }>${translator.t('list.previous')}</button>
          <button type="button" class="dc-button" data-page="1" ${
            this.page >= pages - 1 ? 'disabled' : ''
          }>${translator.t('list.next')}</button>
        </div>
      </div>`;
  }

  private bind(): void {
    const root = this.root;
    if (!root) return;

    const search = root.querySelector<HTMLInputElement>('[data-search]');
    // A path typed over is a substring again, not the department's cut; a
    // name searched keeps the organization filtered by.
    const path = this.options.entity.organizationPath;
    search?.addEventListener('input', () => {
      this.search = search.value;
      if (this.searchAttribute === path) this.under = undefined;
      this.remember();
      if (this.searchTimer) clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(
        () => background(() => this.reload(), 'reload', this.options.report),
        250
      );
    });

    root
      .querySelector<HTMLSelectElement>('[data-search-attribute]')
      ?.addEventListener('change', event => {
        if (this.searchAttribute === path) this.under = undefined;
        this.searchAttribute = (event.target as HTMLSelectElement).value;
        this.remember();
        background(() => this.reload(), 'reload', this.options.report);
      });

    root
      .querySelector<HTMLSelectElement>('[data-page-size]')
      ?.addEventListener('change', event => {
        this.pageSize = Number((event.target as HTMLSelectElement).value);
        this.page = 0;
        rememberPageSize(this.pageSize);
        this.turnPage();
      });

    for (const button of Array.from(
      root.querySelectorAll<HTMLElement>('[data-page]')
    )) {
      button.addEventListener('click', () => {
        this.page += Number(button.dataset.page);
        this.turnPage();
      });
    }

    root
      .querySelector<HTMLInputElement>('[data-select-all]')
      ?.addEventListener('change', event => {
        const checked = (event.target as HTMLInputElement).checked;
        for (const box of Array.from(
          root.querySelectorAll<HTMLInputElement>('[data-select]')
        )) {
          const id = box.dataset.select as string;
          if (checked) this.selected.add(id);
          else this.selected.delete(id);
        }
        this.draw();
        this.announceSelection();
      });

    for (const box of Array.from(
      root.querySelectorAll<HTMLInputElement>('[data-select]')
    )) {
      box.addEventListener('change', () => {
        const id = box.dataset.select as string;
        if (box.checked) this.selected.add(id);
        else this.selected.delete(id);
        this.draw();
        this.announceSelection();
      });
    }

    for (const row of Array.from(
      root.querySelectorAll<HTMLElement>('tbody tr')
    )) {
      row.addEventListener('click', event => {
        // The link follows itself, into this tab or, with Ctrl, a new one:
        // opening the card here as well would take this tab with it.
        if (
          (event.target as HTMLElement).closest(
            '.dc-checkbox-cell, .dc-row-link'
          )
        )
          return;
        this.options.onOpen(row.dataset.id as string);
      });
    }

    root
      .querySelector('[data-leave-imported]')
      ?.addEventListener('click', () =>
        background(
          () => this.leaveImported(),
          'leaveImported',
          this.options.report
        )
      );

    this.bindOrder(root);

    root.querySelector('[data-list-all]')?.addEventListener('click', () => {
      this.listEverything = true;
      background(() => this.reload(), 'reload', this.options.report);
    });

    const toggle = root.querySelector<HTMLElement>('[data-export-menu]');
    const menu = root.querySelector<HTMLElement>('#dc-export-all');
    const closeMenu = toggle && menu ? bindMenu(toggle, menu) : undefined;
    for (const item of Array.from(
      root.querySelectorAll<HTMLElement>('[data-export-all]')
    ))
      item.addEventListener('click', () => {
        closeMenu?.();
        this.exportResult(item.dataset.exportAll as ExportScope);
      });

    root.querySelector('[data-export]')?.addEventListener('click', () => {
      this.exportSelection();
    });

    for (const button of Array.from(
      root.querySelectorAll<HTMLElement>('[data-bulk-action]')
    ))
      button.addEventListener('click', () => {
        const action =
          this.options.bulkActions?.[Number(button.dataset.bulkAction)];
        // One at a time: a second, clicked while the first read what it
        // offers, opened over it.
        if (!action || this.bulkRunning) return;
        const selected = this.entries.filter(([id]) => this.selected.has(id));
        this.bulkRunning = true;
        background(
          () =>
            action
              .run(selected)
              .finally(() => (this.bulkRunning = false))
              .then(changed => {
                // Nor read again once another page replaced the list.
                if (!changed || root.isConnected === false) return;
                this.selected.clear();
                background(
                  () => this.reload(true),
                  'reload',
                  this.options.report
                );
              })
              // An action says its own failures; nothing is left to tell.
              .catch(() => undefined),
          'bulkAction',
          this.options.report
        );
      });

    root
      .querySelector('[data-delete-selected]')
      ?.addEventListener('click', () => {
        // Read again only once something went: a Cancel leaves the page,
        // the selection and the focus, back on this button, as they were.
        // The selection's own order, as the reader ticked the rows: the
        // refusals are said in that order, not the table's.
        const entries = new Map(this.entries);
        const selected = [...this.selected].flatMap(id => {
          const entry = entries.get(id);
          return entry ? ([[id, entry]] as [string, Entry][]) : [];
        });
        background(
          () =>
            this.options
              .onDelete(selected)
              .then(deleted => (deleted ? this.reload() : undefined)),
          'options.onDelete',
          this.options.report
        );
      });
  }

  /** Bind the headings that sort and the filters (#409). */
  private bindOrder(root: HTMLElement): void {
    for (const button of Array.from(
      root.querySelectorAll<HTMLElement>('[data-sort]')
    ))
      button.addEventListener('click', () => {
        const column = button.dataset.sort as string;
        this.sort = nextSort(this.sort, column, this.columns[0]);
        this.arrange();
        this.page = 0;
        this.draw();
      });
    for (const select of Array.from(
      root.querySelectorAll<HTMLSelectElement>('[data-filter-by]')
    ))
      select.addEventListener('change', () => {
        const name = select.dataset.filterBy as string;
        if (select.value) this.filters[name] = select.value;
        else delete this.filters[name];
        this.refilter();
      });
    const organization = root.querySelector<HTMLInputElement>(
      '[data-filter-organization]'
    );
    organization?.addEventListener('change', () =>
      this.refilter(
        this.leaveOrganization(organization.value.trim() || undefined)
      )
    );
    root
      .querySelector<HTMLInputElement>('[data-filter-subtree]')
      ?.addEventListener('change', event => {
        this.subOrganizations = (event.target as HTMLInputElement).checked;
        this.refilter();
      });
    root
      .querySelector('[data-clear-filters]')
      ?.addEventListener('click', () => {
        this.filters = {};
        this.subOrganizations = true;
        this.refilter(this.leaveOrganization(undefined));
      });
  }

  /**
   * Filter by another organization, or none. The path searched for the one
   * left goes with it, as an organization's card opens its list on it: the
   * branch is then read again, the same whether the field is emptied or
   * Clear filters pressed.
   *
   * @param under the organization's path, if any
   * @returns whether the branch is to be read again
   */
  private leaveOrganization(under: string | undefined): boolean {
    const searched =
      this.under !== undefined &&
      this.searchAttribute === this.options.entity.organizationPath &&
      this.query === this.under;
    this.under = under;
    if (searched) this.search = '';
    return searched;
  }

  /**
   * Show the rows the filters now keep, from the first page; the rows ticked
   * that are no longer shown are no longer selected, so that no action
   * reaches a row the reader does not see. With nothing read yet, the
   * branch is read as List without searching does, bounded.
   *
   * @param readAgain read the branch again, the search having changed
   */
  private refilter(readAgain = false): void {
    if (readAgain || (!this.loaded && !this.loading)) {
      if (this.filtering()) this.listEverything = true;
      background(() => this.reload(), 'reload', this.options.report);
      return;
    }
    this.arrange();
    this.page = 0;
    this.pruneSelection();
    this.draw();
    // A load on its way says what it brings when it arrives.
    if (!this.loading) this.announceLoaded();
  }

  /** How the values of the entries are named in a file. */
  private exportContext(): ExportContext {
    return {
      entity: this.options.entity,
      language: this.options.translator.language,
      pointerLabel: this.options.pointerLabel,
      organizationRoot: this.options.organizationRoot,
      pathSeparator: this.options.pathSeparator,
    };
  }

  /**
   * Hand the selection to the browser as a CSV file, written as the import's
   * template is: with a byte-order mark, without which a spreadsheet reads
   * an accented name as mojibake. Its headings and values are those of
   * Export all, the list's columns.
   */
  private exportSelection(): void {
    const entries = this.entries
      .filter(([id]) => this.selected.has(id))
      .map(([, entry]) => entry);
    downloadCsv(
      `${this.options.entity.pluralName}.csv`,
      listCsv(this.exportContext(), this.columns, entries)
    );
  }

  /**
   * Hand the whole result — every page, after the search and the cut — to
   * the browser. It is what the list read: no request is made for a row.
   *
   * @param scope the list's columns, or every readable attribute
   */
  private exportResult(scope: ExportScope): void {
    downloadCsv(
      exportFileName(this.options.entity.pluralName, new Date()),
      listCsv(
        this.exportContext(),
        exportColumns(this.options.entity, this.columns, scope),
        this.entries.map(([, entry]) => entry)
      )
    );
  }

  /** Reload after a change made elsewhere. */
  async refresh(): Promise<void> {
    await this.reload();
  }
}
