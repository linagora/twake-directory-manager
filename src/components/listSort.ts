/**
 * The order of a list's rows (#409): by identifier until the reader clicks a
 * column's heading, then by that column, ascending, and descending on a
 * second click. The rows are those the list read, in the browser: no request
 * is made to sort them.
 *
 * @module twake-directory-manager/components/listSort
 */

import { parseByteSize } from '../format';
import type { Entry, SchemaAttribute } from '../types';

/** The column the rows are sorted by, and which way. */
export interface ListSort {
  column: string;
  descending?: boolean;
}

/** What a row is compared by: a number, a text, or nothing to compare. */
export type SortKey = number | string | undefined;

/**
 * The order after a click on a column's heading: the same column turned
 * around, another one ascending.
 *
 * @param current the order now; the first column ascending when none was chosen
 * @param column the column clicked
 * @param first the first column, the identifier
 * @returns the new order
 */
export function nextSort(
  current: ListSort | undefined,
  column: string,
  first: string
): ListSort {
  const now = current ?? { column: first };
  return now.column === column
    ? { column, descending: !now.descending }
    : { column };
}

/**
 * What a value is compared by: a number by its value, a size by its bytes, a
 * date by its digits (a directory writes them largest unit first),
 * anything else by the text the column shows — a state or a type by its name
 * in the interface's language.
 *
 * @param attr the column's attribute
 * @param raw the value stored
 * @param shown the value as the column shows it
 * @returns the key, undefined for an empty value
 */
export function sortKey(
  attr: SchemaAttribute | undefined,
  raw: string,
  shown: string
): SortKey {
  if (!raw.trim()) return undefined;
  if (attr?.normalize === 'byteSize') return parseByteSize(raw);
  if (attr?.type === 'number' || attr?.type === 'integer') {
    const value = Number(raw);
    return Number.isNaN(value) ? undefined : value;
  }
  // `2026-12-12` and `20261212093000Z` alike: year to second, as a number.
  if (attr?.type === 'date') {
    const digits = raw.replace(/\D/g, '').slice(0, 14);
    return digits ? Number(digits.padEnd(14, '0')) : undefined;
  }
  return shown || undefined;
}

/** By identifier, as the list always sorted. */
function byId(a: [string, Entry], b: [string, Entry]): number {
  return a[0].localeCompare(b[0], undefined, { sensitivity: 'base' });
}

/**
 * Sort the rows. Texts compare without regard to case or accents, and their
 * numbers by value (`E-9` before `E-10`); empty values come last whichever
 * way, and rows of equal values by identifier.
 *
 * @param rows the rows
 * @param sort the order chosen, if any
 * @param first the first column, sorted by identifier
 * @param key what a row is compared by in a column
 * @param language the interface's language
 * @returns the rows, sorted, in a new array
 */
export function sortRows(
  rows: [string, Entry][],
  sort: ListSort | undefined,
  first: string,
  key: (entry: Entry, column: string) => SortKey,
  language: string
): [string, Entry][] {
  const direction = sort?.descending ? -1 : 1;
  if (!sort || sort.column === first)
    return [...rows].sort((a, b) => direction * byId(a, b));
  const collator = new Intl.Collator(language, {
    sensitivity: 'base',
    numeric: true,
  });
  const keyed = rows.map(row => ({ row, key: key(row[1], sort.column) }));
  keyed.sort((a, b) => {
    if (a.key === undefined || b.key === undefined)
      return a.key === b.key
        ? byId(a.row, b.row)
        : a.key === undefined
          ? 1
          : -1;
    const order =
      typeof a.key === 'number' && typeof b.key === 'number'
        ? a.key - b.key
        : collator.compare(String(a.key), String(b.key));
    return order ? direction * order : byId(a.row, b.row);
  });
  return keyed.map(({ row }) => row);
}
