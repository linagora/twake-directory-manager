/**
 * The renames of accounts and groups and the moves of organizations, as the
 * client sends them and reads their answers (src/api/renames.ts, #410).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import nock from 'nock';

import { ConsoleApiClient } from '../../src/api/ConsoleApiClient';
import { RenameRoutes } from '../../src/api/renames';
import type { EntityDescriptor } from '../../src/types';

const FIXTURES = join(__dirname, '..', 'fixtures');
const config = (): Record<string, unknown> =>
  JSON.parse(readFileSync(join(FIXTURES, 'config.json'), 'utf8')) as Record<
    string,
    unknown
  >;

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const engineering = `ou=Engineering,${top}`;

describe('api/renames', () => {
  const baseUrl = 'http://renames.test';
  let api: ConsoleApiClient;
  let users: EntityDescriptor;
  let groups: EntityDescriptor;

  beforeEach(async () => {
    nock(baseUrl).get('/api/v1/config').reply(200, config());
    api = new ConsoleApiClient(baseUrl);
    const entities = await api.discover();
    users = entities.find(entity => entity.key === 'users') as EntityDescriptor;
    groups = entities.find(
      entity => entity.key === 'groups'
    ) as EntityDescriptor;
  });
  afterEach(() => nock.cleanAll());

  it('should read the routes the server publishes', () => {
    expect(users.renames).to.equal(true);
    expect(groups.renames).to.equal(true);
    expect(api.renames.movesOrganizations).to.equal(true);
  });

  it('should offer nothing a server does not publish', async () => {
    const answer = config() as {
      features: {
        ldapGroups: { endpoints: Record<string, string> };
        ldapOrganizations: { endpoints: Record<string, string> };
      };
    };
    delete answer.features.ldapGroups.endpoints.rename;
    delete answer.features.ldapOrganizations.endpoints.move;
    nock(baseUrl).get('/api/v1/config').reply(200, answer);
    const bare = new ConsoleApiClient(baseUrl);
    const entities = await bare.discover();
    expect(entities.find(entity => entity.key === 'groups')?.renames).to.equal(
      false
    );
    expect(bare.renames.movesOrganizations).to.equal(false);
    const routes = new RenameRoutes(() => Promise.reject(new Error('no call')));
    let failure: unknown;
    try {
      await routes.moveOrganization(sales, engineering);
    } catch (err) {
      failure = err;
    }
    expect(failure).to.be.instanceOf(Error);
  });

  it('should rename an account by its new identifier, and say when every reference followed', async () => {
    let sent: unknown;
    nock(baseUrl)
      .post('/api/v1/ldap/users/feat-4-user/rename', body => {
        sent = body;
        return true;
      })
      .reply(200, {
        success: true,
        dn: 'uid=feat-4-renamed,ou=users,dc=example,dc=com',
        referencesUpdated: 2,
      });
    const outcome = await api.renames.rename(
      users,
      'feat-4-user',
      'feat-4-renamed'
    );
    expect(sent).to.deep.equal({ newId: 'feat-4-renamed' });
    expect(outcome).to.deep.equal({
      dn: 'uid=feat-4-renamed,ou=users,dc=example,dc=com',
      complete: true,
    });
  });

  it('should tell a group renamed with references left behind (207)', async () => {
    nock(baseUrl)
      .post('/api/v1/ldap/groups/feat-4-group/rename', { newId: 'feat-4-list' })
      .reply(207, {
        success: false,
        dn: 'cn=feat-4-list,ou=groups,dc=example,dc=com',
        referencesUpdated: 1,
        referencesFailed: [{ attribute: 'member', count: 2 }],
      });
    const outcome = await api.renames.rename(
      groups,
      'feat-4-group',
      'feat-4-list'
    );
    expect(outcome.complete).to.equal(false);
    expect(outcome.dn).to.equal('cn=feat-4-list,ou=groups,dc=example,dc=com');
  });

  it('should carry a refused rename with its status', async () => {
    nock(baseUrl)
      .post('/api/v1/ldap/users/feat-4-user/rename')
      .reply(409, { error: 'user "alice" already exists' });
    let failure: { status?: number } | undefined;
    try {
      await api.renames.rename(users, 'feat-4-user', 'alice');
    } catch (err) {
      failure = err as { status?: number };
    }
    expect(failure?.status).to.equal(409);
  });

  it('should move an organization through the published route, its DN encoded', async () => {
    let sent: unknown;
    const moved = `ou=feat-4-org,${engineering}`;
    nock(baseUrl)
      .post(
        uri =>
          decodeURIComponent(uri) ===
          `/api/v1/ldap/organizations/ou=feat-4-org,${sales}/move`,
        body => {
          sent = body;
          return true;
        }
      )
      .reply(200, { success: true, newDn: moved, referencesUpdated: 5 });
    const outcome = await api.renames.moveOrganization(
      `ou=feat-4-org,${sales}`,
      engineering
    );
    expect(sent).to.deep.equal({ targetOrgDn: engineering });
    expect(outcome).to.deep.equal({ dn: moved, complete: true });
  });

  it('should tell a move whose entries did not all follow (207)', async () => {
    nock(baseUrl)
      .post(/\/api\/v1\/ldap\/organizations\/.*\/move$/)
      .reply(207, {
        success: false,
        newDn: `ou=feat-4-org,${engineering}`,
        referencesUpdated: 3,
        referencesFailed: [{ attribute: 'twakeDepartmentPath', count: 1 }],
      });
    const outcome = await api.renames.moveOrganization(
      `ou=feat-4-org,${sales}`,
      engineering
    );
    expect(outcome.complete).to.equal(false);
  });
});
