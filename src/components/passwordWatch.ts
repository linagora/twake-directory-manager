/**
 * The Overview's _Locked accounts_ and _Passwords expiring soon_ (#426): what
 * ldap-rest's `locked-accounts` and `expiring-soon` list in the caller's
 * branches, each with its count, a name leading to the card. The lists offer
 * no action of their own: Unlock and Reset password are on the card, one click
 * away, until the server names each account's organization
 * (linagora/ldap-rest#911), which the rights on a row would be judged by.
 *
 * @module twake-directory-manager/components/passwordWatch
 */

import type { ExpiringAccount, LockedAccount } from '../api/passwordPolicy';
import { formatInstant, rdnValue } from '../format';
import type { Translator } from '../i18n';
import { html, type SafeHtml } from '../shared/html';
import { dataTable } from '../ui/table';

/**
 * The rows a list shows, the others counted after it: the server lists every
 * account at once, unpaged (linagora/ldap-rest#912), and the Overview is not
 * the place to read hundreds of them.
 */
export const SHOWN_ROWS = 50;

/** An account of either list, as both name it. */
type Listed = Pick<LockedAccount, 'dn' | 'uid' | 'displayName' | 'mail'>;

/** The address of an account's card, from its DN; none when no page shows it. */
export type CardHref = (dn: string) => string | undefined;

/**
 * _Locked accounts (N)_, latest first; `undefined` when they could not be
 * read, which is said in the section alone.
 *
 * @param translator the interface's words
 * @param accounts the accounts the directory locked after failed sign-ins
 * @param href the address of an account's card
 */
export function lockedSection(
  translator: Translator,
  accounts: LockedAccount[] | undefined,
  href: CardHref
): SafeHtml {
  const t = translator.t.bind(translator);
  const { language } = translator;
  return section(
    'locked',
    accounts
      ? t('passwordWatch.locked', { count: accounts.length })
      : t('passwordWatch.lockedTitle'),
    t('passwordWatch.lockedHelp'),
    !accounts
      ? failed('locked', t('passwordWatch.lockedFailed'))
      : !accounts.length
        ? empty('locked', t('passwordWatch.lockedEmpty'))
        : table('locked', translator, [
            t('passwordWatch.column.lockedAt'),
            t('passwordWatch.column.failures'),
          ])(
            accounts.map(account =>
              row(account, href, [
                formatInstant(account.lockedAt, language) ?? '',
                String(account.failureCount ?? 0),
              ])
            )
          )
  );
}

/**
 * _Passwords expiring soon (N)_, within the server's warning period,
 * soonest first; `undefined` when they could not be read. A password expired
 * already is not listed: the server leaves it out.
 *
 * @param translator the interface's words
 * @param expiring the accounts, and the period they fall in, in days
 * @param href the address of an account's card
 */
export function expiringSection(
  translator: Translator,
  expiring: { days: number; accounts: ExpiringAccount[] } | undefined,
  href: CardHref
): SafeHtml {
  const t = translator.t.bind(translator);
  const { language } = translator;
  return section(
    'expiring',
    expiring
      ? t('passwordWatch.expiring', { count: expiring.accounts.length })
      : t('passwordWatch.expiringTitle'),
    expiring
      ? t('passwordWatch.expiringHelp', { count: expiring.days })
      : undefined,
    !expiring
      ? failed('expiring', t('passwordWatch.expiringFailed'))
      : !expiring.accounts.length
        ? empty(
            'expiring',
            t('passwordWatch.expiringEmpty', { count: expiring.days })
          )
        : table('expiring', translator, [t('passwordWatch.column.expiresAt')])(
            expiring.accounts.map(account =>
              row(account, href, [
                formatInstant(account.expiresAt, language) ?? '',
              ])
            )
          )
  );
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
      <h2 id="dc-${kind}-accounts">${heading}</h2>
      ${help ? html`<p class="dc-muted">${help}</p>` : ''}
      ${content}
    </section>`;
}

/** What says a list holds nothing. */
function empty(kind: string, text: string): SafeHtml {
  return html`<p class="dc-muted" data-${kind}-empty>${text}</p>`;
}

/** What says a list could not be read. */
function failed(kind: string, text: string): SafeHtml {
  return html`<p class="dc-muted" data-${kind}-failed>${text}</p>`;
}

/**
 * The table of a list: the name, the identifier, the mail, then the list's own
 * columns; its first {@link SHOWN_ROWS} rows, and how many more there are.
 */
function table(
  kind: string,
  translator: Translator,
  headings: string[]
): (rows: SafeHtml[]) => SafeHtml {
  return rows =>
    html`${dataTable({
      className: 'dc-password-table',
      name: { labelledBy: `dc-${kind}-accounts` },
      columns: [
        translator.t('passwordWatch.column.name'),
        translator.t('passwordWatch.column.identifier'),
        translator.t('passwordWatch.column.mail'),
        ...headings,
      ].map(heading => ({ heading })),
      rows: rows.slice(0, SHOWN_ROWS),
    })}${
      rows.length > SHOWN_ROWS
        ? html`<p class="dc-muted" data-${kind}-more>${translator.t(
            'passwordWatch.more',
            { count: rows.length - SHOWN_ROWS }
          )}</p>`
        : ''
    }`;
}

/** One account: its name, a link to its card, its identifier, then `cells`. */
function row(account: Listed, href: CardHref, cells: string[]): SafeHtml {
  const id = account.uid || rdnValue(account.dn);
  const name = account.displayName || id;
  const link = href(account.dn);
  return html`<tr data-account="${id}">
    <td>${link ? html`<a href="${link}">${name}</a>` : name}</td>
    <td>${id}</td>
    <td>${account.mail ?? ''}</td>
    ${cells.map(cell => html`<td>${cell}</td>`)}
  </tr>`;
}
