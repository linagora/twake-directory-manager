import type { Page } from '@playwright/test';

export interface ApiAnswer {
  status: number;
  body: unknown;
}

/**
 * Whether the server serving this page delegates group membership: ldap-rest
 * lists the delegated groups in the scope from 2.2.0. The suite also runs
 * against the floor, 2.1.0, where the console and the group lists know no
 * delegation.
 */
export async function serverDelegatesGroups(page: Page): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/authz/scope');
  const scope = answer.body as { delegatedGroups?: unknown[] };
  return (scope.delegatedGroups?.length ?? 0) > 0;
}

/**
 * The role the server gives the signed-in person on a branch, as the scope reports it:
 * `admin`, `helpdesk` or `reader` from ldap-rest 2.10.0 (#424), none before it. The suite also
 * runs against the floor of the range, where the helpdesk and the readers of the seed are named
 * on the organization and hold nothing.
 */
export async function roleOn(
  page: Page,
  branch: string
): Promise<string | undefined> {
  const answer = await callApi(page, 'GET', '/api/v1/authz/scope');
  const scope = answer.body as { branches?: { dn: string; role?: string }[] };
  return scope.branches?.find(item => item.dn === branch)?.role;
}

/**
 * Whether the server serving this page is at least this version of ldap-rest, as
 * `GET /api/v1/config` says it: for a fix no route or field tells, as Unlock on an account locked
 * after failed sign-ins, which OpenLDAP 2.6 refused before ldap-rest 2.6.2 (it deleted
 * `pwdFailureTime`). A server that does not say its version is taken for an older one.
 *
 * @param least the version, `major.minor.patch`
 */
export async function serverAtLeast(
  page: Page,
  least: string
): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/config');
  const version = (answer.body as { version?: string }).version;
  if (!version) return false;
  const parts = (text: string): number[] =>
    text.split(/[.-]/, 3).map(part => Number.parseInt(part, 10) || 0);
  const [have, want] = [parts(version), parts(least)];
  const differs = have.findIndex((part, index) => part !== want[index]);
  return differs === -1 || have[differs] > want[differs];
}

/**
 * Whether the server serving this page keeps whom a hand-over to the transit branch is for, and
 * a note: the scope names the two attributes in `transitAddress` from ldap-rest 2.10.0 (#421),
 * when the stack's options name them. The suite also runs against the floor of the range.
 */
export async function serverAddressesHandOvers(page: Page): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/authz/scope');
  return !!(answer.body as { transitAddress?: unknown }).transitAddress;
}

/**
 * Calls the console's server from the page, with the page's session cookie, as a person
 * replaying a request from the browser would. Every call gives up after 8 s: an answer that
 * never comes fails the test instead of hanging it.
 */
export async function callApi(
  page: Page,
  method: string,
  path: string,
  body?: unknown
): Promise<ApiAnswer> {
  return page.evaluate(
    async ({ method, path, body }) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(path, {
          method,
          headers:
            body === undefined ? {} : { 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
          redirect: 'manual',
        });
        const text = await response.text();
        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text);
        } catch {
          // not JSON: kept as text
        }
        return { status: response.status, body: parsed };
      } finally {
        clearTimeout(timer);
      }
    },
    { method, path, body }
  );
}

/** What the server says of its trash (`features.trash`), none when it keeps none. */
export async function trashOf(
  page: Page
): Promise<{ retentionDays?: number; watchedBases?: string[] } | undefined> {
  const answer = await callApi(page, 'GET', '/api/v1/config');
  return (
    answer.body as {
      features?: {
        trash?: { retentionDays?: number; watchedBases?: string[] };
      };
    }
  ).features?.trash;
}

/**
 * What the delete question says of an account or a group: restorable when the stack keeps
 * them in the trash (#423, from the ldap-rest that says which deletes it keeps), gone for
 * good otherwise, as on the floor of the range.
 *
 * @param many whether a selection is deleted
 */
export async function deletionOutcome(
  page: Page,
  many = false
): Promise<string> {
  const trash = await trashOf(page);
  if (!trash?.watchedBases) return 'This cannot be undone.';
  return `${many ? 'They' : 'It'} can be restored from Deleted items for ${
    trash.retentionDays ?? 30
  } days.`;
}

/** Whether the trash holds the last deletion of this DN, as the server lists it. */
export async function inTrash(page: Page, dn: string): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/trash');
  const { entries = [] } = answer.body as {
    entries?: { originalDn: string }[];
  };
  return entries.some(entry => entry.originalDn === dn);
}

/**
 * Whether the server serving this page acts on the disable and deletion dates and lists them:
 * ldap-rest's `core/twake/lifecycleSchedule` publishes its upcoming view in `features.lifecycle`
 * from 2.10.0 (#427), and the console shows it only while the task runs, as the stack has it.
 * The suite also runs against the floor of the range.
 */
export async function serverSchedulesLifecycle(page: Page): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/config');
  const lifecycle = (
    answer.body as {
      features?: {
        lifecycle?: { enabled?: boolean; endpoints?: { upcoming?: string } };
      };
    }
  ).features?.lifecycle;
  return lifecycle?.enabled === true && !!lifecycle.endpoints?.upcoming;
}

/**
 * Whether the server's upcoming list carries each account's organization, which the console
 * judges Postpone… and Cancel by (linagora/ldap-rest#909); ldap-rest 2.10.0 does not, and the
 * list offers no row action.
 *
 * @param link the users' organization link attribute
 */
export async function upcomingCarriesOrganization(
  page: Page,
  link: string
): Promise<boolean> {
  const answer = await callApi(
    page,
    'GET',
    '/api/v1/lifecycle/upcoming?days=30'
  );
  const { upcoming = [] } = answer.body as {
    upcoming?: Record<string, unknown>[];
  };
  return upcoming.some(item => item[link] !== undefined);
}
