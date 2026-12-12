/**
 * The Overview's _Locked accounts_ and _Passwords expiring soon_ (#426): what
 * ldap-rest's `locked-accounts` and `expiring-soon` list in the caller's
 * branches, each with its count, a name leading to the card. Each account
 * carries its organization (linagora/ldap-rest#911): the lists say it, and a
 * row offers _Unlock_ or _Reset password_ to whoever may use them, judged by
 * it, as the card does.
 *
 * @module twake-directory-manager/components/passwordWatch
 */

import type {
  ExpiringAccount,
  ListedAccount,
  LockedAccount,
} from '../api/passwordPolicy';
import { formatInstant, rdnValue } from '../format';
import type { Translator } from '../i18n';
import { html, type SafeHtml } from '../shared/html';
import { dataTable } from '../ui/table';

/**
 * The accounts the server is asked for, at most, per list
 * (linagora/ldap-rest#912): the Overview is not the place to read hundreds
 * of them. The bound counts the accounts the caller only reads, which the
 * lists leave out.
 */
export const LISTED_ROWS = 50;

/** The address of an account's card, from its DN; none when no page shows it. */
export type CardHref = (dn: string) => string | undefined;

/** An account of a list, and what its row offers. */
export interface WatchedRow<T extends ListedAccount> {
  account: T;
  /** Its organization, as a path; none when the server names none */
  organization?: string;
  /** Whether the row offers Unlock */
  unlock?: boolean;
  /** Whether the row offers Reset password */
  reset?: boolean;
}

/** A list, as the Overview shows it. */
export interface WatchList<T extends ListedAccount> {
  /** Its rows, in order */
  rows: WatchedRow<T>[];
  /** Whether the server said more matched than it gave */
  truncated: boolean;
}

/**
 * _Locked accounts (N)_, latest first: those the server read, in the
 * directory's order up to its bound, sorted then; `undefined` when they
 * could not be read, which is said in the section alone.
 *
 * @param translator the interface's words
 * @param list the accounts the directory locked after failed sign-ins
 * @param href the address of an account's card
 */
export function lockedSection(
  translator: Translator,
  list: WatchList<LockedAccount> | undefined,
  href: CardHref
): SafeHtml {
  const t = translator.t.bind(translator);
  const { language } = translator;
  return section(
    'locked',
    list
      ? t('passwordWatch.locked', { count: counted(list) })
      : t('passwordWatch.lockedTitle'),
    t('passwordWatch.lockedHelp'),
    !list
      ? failed('locked', t('passwordWatch.lockedFailed'))
      : !list.rows.length
        ? list.truncated
          ? truncatedLine('locked', translator)
          : empty('locked', t('passwordWatch.lockedEmpty'))
        : table('locked', translator, list, href, [
            t('passwordWatch.column.lockedAt'),
            t('passwordWatch.column.failures'),
          ])(({ account }) => [
            formatInstant(account.lockedAt, language) ?? '',
            String(account.failureCount ?? 0),
          ])
  );
}

/**
 * _Passwords expiring soon (N)_, within the server's warning period,
 * soonest first; `undefined` when they could not be read. A password
 * expired already is not listed: the server leaves it out.
 *
 * @param translator the interface's words
 * @param expiring the accounts, and the period they fall in, in days
 * @param href the address of an account's card
 */
export function expiringSection(
  translator: Translator,
  expiring: (WatchList<ExpiringAccount> & { days: number }) | undefined,
  href: CardHref
): SafeHtml {
  const t = translator.t.bind(translator);
  const { language } = translator;
  return section(
    'expiring',
    expiring
      ? t('passwordWatch.expiring', { count: counted(expiring) })
      : t('passwordWatch.expiringTitle'),
    expiring
      ? t('passwordWatch.expiringHelp', { count: expiring.days })
      : undefined,
    !expiring
      ? failed('expiring', t('passwordWatch.expiringFailed'))
      : !expiring.rows.length
        ? expiring.truncated
          ? truncatedLine('expiring', translator)
          : empty(
              'expiring',
              t('passwordWatch.expiringEmpty', { count: expiring.days })
            )
        : table('expiring', translator, expiring, href, [
            t('passwordWatch.column.expiresAt'),
          ])(({ account }) => [
            formatInstant(account.expiresAt, language) ?? '',
          ])
  );
}

/** A list's count: "N+" when the server said more matched. */
function counted(list: WatchList<ListedAccount>): string {
  return `${list.rows.length}${list.truncated ? '+' : ''}`;
}

/** A section: its heading, which names its table, a line on what it lists. */
function section(
  kind: string,
  heading: string,
  help: string | undefined,
  content: SafeHtml
): SafeHtml {
  return html`
    <section class="dc-password-watch" data-${kind}-section>
      <h2 id="dc-${kind}-accounts" tabindex="-1">${heading}</h2>
      ${help ? html`<p class="dc-muted">${help}</p>` : ''}
      ${content}
    </section>`;
}

/** What says a list holds nothing. */
function empty(kind: string, text: string): SafeHtml {
  return html`<p class="dc-muted" data-${kind}-empty>${text}</p>`;
}

/**
 * What says the server matched more accounts than it read: the bound counts
 * the accounts the caller only reads too, which the list leaves out, so the
 * rows shown may be fewer than the bound, or none.
 */
function truncatedLine(kind: string, translator: Translator): SafeHtml {
  return html`<p class="dc-muted" data-${kind}-truncated>${translator.t(
    'passwordWatch.truncated'
  )}</p>`;
}

/** What says a list could not be read. */
function failed(kind: string, text: string): SafeHtml {
  return html`<p class="dc-muted" data-${kind}-failed>${text}</p>`;
}

/**
 * The table of a list: the name, the identifier, the mail, the organization,
 * then the list's own columns and the row actions, when any row has one; and
 * a line when the server said it holds more.
 *
 * The buttons name a row by its place in the list: `data-row-unlock` and
 * `data-row-reset`.
 */
function table<T extends ListedAccount>(
  kind: string,
  translator: Translator,
  list: WatchList<T>,
  href: CardHref,
  headings: string[]
): (cells: (row: WatchedRow<T>) => string[]) => SafeHtml {
  const t = translator.t.bind(translator);
  const acts = list.rows.some(row => row.unlock || row.reset);
  return cells =>
    html`${dataTable({
      className: 'dc-password-table',
      name: { labelledBy: `dc-${kind}-accounts` },
      columns: [
        { heading: t('passwordWatch.column.name') },
        { heading: t('passwordWatch.column.identifier') },
        { heading: t('passwordWatch.column.mail') },
        { heading: t('passwordWatch.column.organization') },
        ...headings.map(heading => ({ heading })),
        ...(acts
          ? [{ heading: t('passwordWatch.column.actions'), hidden: true }]
          : []),
      ],
      rows: list.rows.map((row, index) =>
        rowMarkup(row, index, href, cells(row), acts, translator)
      ),
    })}${list.truncated ? truncatedLine(kind, translator) : ''}`;
}

/**
 * One account: its name, a link to its card, its identifier, its mail, its
 * organization, then `cells` and its actions.
 */
function rowMarkup(
  { account, organization, unlock, reset }: WatchedRow<ListedAccount>,
  index: number,
  href: CardHref,
  cells: string[],
  acts: boolean,
  translator: Translator
): SafeHtml {
  const t = translator.t.bind(translator);
  const id = account.uid || rdnValue(account.dn);
  const name = account.displayName || id;
  const link = href(account.dn);
  return html`<tr data-account="${id}">
    <td>${link ? html`<a href="${link}">${name}</a>` : name}</td>
    <td>${id}</td>
    <td>${account.mail ?? ''}</td>
    <td>${organization ?? ''}</td>
    ${cells.map(cell => html`<td>${cell}</td>`)}
    ${
      acts
        ? html`<td class="dc-password-actions">${
            unlock
              ? html`<button type="button" class="dc-button" data-row-unlock="${index}"
                  aria-label="${t('passwordWatch.unlockNamed', { name })}">${t(
                    'lock.unlock'
                  )}</button>`
              : ''
          }${
            reset
              ? html`<button type="button" class="dc-button" data-row-reset="${index}"
                  aria-label="${t('passwordWatch.resetNamed', { name })}">${t(
                    'password.title'
                  )}</button>`
              : ''
          }</td>`
        : ''
    }
  </tr>`;
}
