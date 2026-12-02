import { createHash, createHmac } from 'node:crypto';

import type { APIRequestContext, APIResponse } from '@playwright/test';

import { expect, test } from '../support/fixtures';
import { env } from '../support/env';

/** The service of the stack's API (scripts/qa-environment/start.sh), signing as admin */
const SERVICE = 'qa-sync';
const SECRET = 'qa-hmac-secret-qa-hmac-secret-qa-hmac';

const apiPort = env.stack?.apiPort ?? null;
const api = (path: string): string => `http://localhost:${apiPort}${path}`;

/** ldap-rest's core/auth/hmac header: `METHOD|PATH|timestamp|sha256(body)`, signed */
function signed(
  method: string,
  path: string,
  body?: string,
  secret = SECRET
): Record<string, string> {
  const timestamp = Date.now();
  const hash =
    body === undefined ? '' : createHash('sha256').update(body).digest('hex');
  const signature = createHmac('sha256', secret)
    .update(`${method}|${path}|${timestamp}|${hash}`)
    .digest('hex');
  return {
    Authorization: `HMAC-SHA256 ${SERVICE}:${timestamp}:${signature}`,
  };
}

/** A request to the API alone, signed unless told otherwise */
async function call(
  request: APIRequestContext,
  method: string,
  path: string,
  options: { body?: unknown; sign?: boolean; secret?: string } = {}
): Promise<APIResponse> {
  const body =
    options.body === undefined ? undefined : JSON.stringify(options.body);
  const headers: Record<string, string> =
    options.sign === false ? {} : signed(method, path, body, options.secret);
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return request.fetch(api(path), {
    method,
    headers,
    data: body,
    maxRedirects: 0,
  });
}

test.describe('API the API alone, on a port of its own', () => {
  test.skip(
    apiPort === null,
    "the image's ldap-rest runs one server: instances came with 2.7.0"
  );

  test('API-01 answers a signed request as the account the service names, and nothing else', async ({
    request,
  }) => {
    expect((await request.get(api('/healthz'))).status()).toBe(200);
    const scope = '/api/v1/authz/scope';
    expect((await call(request, 'GET', scope, { sign: false })).status()).toBe(
      401
    );
    expect(
      (await call(request, 'GET', scope, { secret: 'not-the-secret' })).status()
    ).toBe(401);
    const answer = await call(request, 'GET', scope);
    expect(answer.status()).toBe(200);
    // authzLinid1 resolved the service's name, admin, who administers the whole directory
    const body = (await answer.json()) as {
      user: string;
      branches: { dn: string; write: boolean }[];
    };
    expect(body.user).toBe('uid=admin,ou=users,dc=example,dc=com');
    expect(body.branches).toEqual([
      expect.objectContaining({
        dn: 'ou=organization,dc=example,dc=com',
        write: true,
      }),
    ]);
  });

  test('API-02 serves no console', async ({ request }) => {
    for (const path of ['/', '/static/console/'])
      expect((await call(request, 'GET', path)).status(), `GET ${path}`).toBe(
        404
      );
  });

  test('API-03 writes as the console does, a signed body included', async ({
    request,
    directory,
  }) => {
    const account = await directory.createUser();
    const write = await call(
      request,
      'PUT',
      `/api/v1/ldap/users/${account.uid}`,
      {
        body: { replace: { mobile: '+976 11 000000' } },
      }
    );
    expect(write.status(), await write.text()).toBe(200);
    expect(await directory.values(account.dn, 'mobile')).toEqual([
      '+976 11 000000',
    ]);
    // A body other than the one signed is refused, and changes nothing
    const path = `/api/v1/ldap/users/${account.uid}`;
    const forged = await request.fetch(api(path), {
      method: 'PUT',
      headers: {
        ...signed(
          'PUT',
          path,
          JSON.stringify({ replace: { mobile: '+976 11 000000' } })
        ),
        'Content-Type': 'application/json',
      },
      data: JSON.stringify({ replace: { mobile: '+976 99 999999' } }),
    });
    expect(forged.status()).toBe(401);
    expect(await directory.values(account.dn, 'mobile')).toEqual([
      '+976 11 000000',
    ]);
  });
});
