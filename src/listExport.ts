/**
 * A list's result as a CSV file an administrator can read and the CSV import
 * takes back.
 *
 * What the list holds is raw directory data: attribute names, DNs. The file
 * is written the way the page says it — the labels of the interface's
 * language as headings, a state or an organization by its name — so that a
 * report needs no cleaning in a spreadsheet; the import matches those same
 * labels, so the file is not a dead end either (#415).
 *
 * @module twake-directory-manager/listExport
 */

import { hasRole } from './api/ConsoleApiClient';
import { writeCsv } from './csv';
import {
  attributeLabel,
  displayValue,
  dnPath,
  editableByteSize,
  entryValue,
  ownValueLabel,
  toList,
} from './format';
import type { EntityDescriptor, Entry } from './types';

/** Which attributes a file holds: the list's columns, or every readable one. */
export type ExportScope = 'shown' | 'all';

/** What names the values of an entity's entries. */
export interface ExportContext {
  entity: EntityDescriptor;
  /** Interface language, for the headings and the sizes */
  language: string;
  /** Readable name of the entry a pointer lands on, when its schema has one */
  pointerLabel?: (dn: string) => string | undefined;
  /** Top of the organization tree, whose own name a path leaves out */
  organizationRoot?: string;
  /** What separates the organizations of a path */
  pathSeparator?: string;
}

/**
 * The attributes of a file, in the order of its columns.
 *
 * "All fields" is every attribute the reader may read, in schema order: the
 * schema the console holds already leaves out what the deployment hides, and
 * what a list never answers is skipped — what the server never returns (a
 * password), `objectClass`, the attributes fixed for every entry, and the
 * group memberships (`memberOf`, operational, read apart on the card).
 * The organization is written once, under the label of its link, by its
 * path: the import fills _Department_ from that column, where it would leave
 * the generated path column unmatched and the required link unfilled.
 *
 * @param entity entity listed
 * @param shown the list's columns
 * @param scope which attributes the file holds
 * @returns attribute names
 */
export function exportColumns(
  entity: EntityDescriptor,
  shown: string[],
  scope: ExportScope
): string[] {
  if (scope === 'shown') return shown;
  return Object.entries(entity.schema.attributes)
    .filter(
      ([name, attr]) =>
        name !== 'objectClass' &&
        !attr.fixed &&
        !attr.neverReturn &&
        !hasRole(attr, 'groupMemberships') &&
        !(name === entity.organizationPath && entity.organizationLink)
    )
    .map(([name]) => name);
}

/**
 * A directory date as the import reads one: `2026-09-30`, not the long form
 * the page writes, which no import would take back.
 *
 * @param value value as stored, `20260930000000Z`
 * @returns the day, or the value as it stands when it is no date
 */
function isoDay(value: string): string {
  const match = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(value.trim());
  return match ? `${match[1]}-${match[2]}-${match[3]}` : value;
}

/** One value as the file writes it. */
function exportedValue(
  context: ExportContext,
  name: string,
  value: string
): string {
  const { entity, language } = context;
  const attr = entity.schema.attributes[name];
  // A nomenclature's own value, as the list names it.
  const own = ownValueLabel(entity, name, value, language);
  if (own) return own;
  // Said in full and in a form the import reads back: the page rounds a size
  // and spells a date out.
  if (attr?.type === 'date') return isoDay(value);
  if (attr?.normalize === 'byteSize') return editableByteSize(value, language);
  // An organization by its path, which its RDN alone would not give.
  if (name === entity.organizationLink)
    return dnPath(
      value,
      context.organizationRoot,
      context.pathSeparator ?? ' / '
    );
  return displayValue(attr, value, context.pointerLabel, language);
}

/**
 * One cell: the values of an attribute, by name, joined with `|` — the
 * separator the import splits a multi-valued cell on.
 *
 * @param context how values are named
 * @param entry the entry
 * @param name the attribute
 * @returns the cell
 */
export function exportCell(
  context: ExportContext,
  entry: Entry,
  name: string
): string {
  return toList(entryValue(entry, name))
    .map(value => exportedValue(context, name, value))
    .join('|');
}

/**
 * The file's content.
 *
 * @param context how values and headings are named
 * @param columns the attributes, from `exportColumns`
 * @param entries the entries to write, in the order given
 * @returns CSV, with a byte-order mark and CRLF as `writeCsv` writes it
 */
export function listCsv(
  context: ExportContext,
  columns: string[],
  entries: Entry[]
): string {
  const { entity, language } = context;
  return writeCsv([
    columns.map(name =>
      attributeLabel(name, entity.schema.attributes[name], language)
    ),
    ...entries.map(entry =>
      columns.map(name => exportCell(context, entry, name))
    ),
  ]);
}

/**
 * The name of the file a whole result is saved as: `users-2026-12-06.csv`.
 *
 * @param list what the list is called
 * @param day the day, local to the reader
 * @returns the file name, safe on every system
 */
export function exportFileName(list: string, day: Date): string {
  const part = (value: number, width = 2): string =>
    String(value).padStart(width, '0');
  const date = `${part(day.getFullYear(), 4)}-${part(day.getMonth() + 1)}-${part(day.getDate())}`;
  return `${list.replace(/[\\/:*?"<>|\s]+/g, '-')}-${date}.csv`;
}

/**
 * Hand a file to the browser to save.
 *
 * @param name the file's name
 * @param content CSV
 */
export function downloadCsv(name: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
