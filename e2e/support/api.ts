import type { Page } from '@playwright/test';

export interface ApiAnswer {
  status: number;
  body: unknown;
}

/**
 * The role the server gives the signed-in person on a branch, as the scope reports it:
 * `admin`, `helpdesk` or `reader` (#424).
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
 * What the delete question says of an account or a group: restorable when the server keeps
 * them in the trash (#423), gone for good otherwise, as on a deployment that keeps no trash.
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

/** Delete for good the trashed entries of this DN, as Deleted items' _Delete for good_ does. */
export async function purgeTrashed(page: Page, dn: string): Promise<void> {
  const answer = await callApi(page, 'GET', '/api/v1/trash');
  const { entries = [] } = answer.body as {
    entries?: { id: string; originalDn: string }[];
  };
  for (const entry of entries.filter(item => item.originalDn === dn)) {
    const purged = await callApi(
      page,
      'DELETE',
      `/api/v1/trash/${encodeURIComponent(entry.id)}`
    );
    if (purged.status >= 300)
      throw new Error(`Purge of ${dn} answered ${purged.status}`);
  }
}

/** Whether the server serves the History (`features.audit.history`, #419). */
export async function servesHistory(page: Page): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/config');
  return !!(answer.body as { features?: { audit?: { history?: boolean } } })
    .features?.audit?.history;
}

/**
 * Whether the server tells an account's Twake services
 * (`features.accountServices`, #420): none on the QA stack, which runs no
 * Twake service.
 */
export async function servesAccountServices(page: Page): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/config');
  return !!(
    answer.body as { features?: { accountServices?: { enabled?: boolean } } }
  ).features?.accountServices?.enabled;
}

/** Whether the server keeps groups from rules (`features.ruleGroups`, #428). */
export async function servesRuleGroups(page: Page): Promise<boolean> {
  const answer = await callApi(page, 'GET', '/api/v1/config');
  return !!(
    answer.body as { features?: { ruleGroups?: { enabled?: boolean } } }
  ).features?.ruleGroups?.enabled;
}
