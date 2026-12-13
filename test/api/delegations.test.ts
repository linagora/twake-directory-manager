/**
 * Who holds a role on the organizations, as the console reads
 * `GET /authz/delegations` (src/api/delegations.ts, #413, #422).
 */
import { expect } from 'chai';

import {
  DELEGATIONS_LIMIT,
  readDelegations,
  roleOf,
} from '../../src/api/delegations';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const sophie = 'uid=sophie.martin,ou=users,dc=example,dc=com';
const admin = 'uid=admin,ou=users,dc=example,dc=com';

/** A client answering one request, and the path it was asked. */
const answering = (
  answer: unknown
): { call: <T>(path: string) => Promise<T>; asked: string[] } => {
  const asked: string[] = [];
  return {
    asked,
    call: <T>(path: string): Promise<T> => {
      asked.push(path);
      return Promise.resolve(answer as T);
    },
  };
};

describe('api/delegations', () => {
  it('should read the whole tree in one request, as many organizations as the server answers', async () => {
    const { call, asked } = answering({
      organizations: [
        {
          dn: sales,
          name: 'Sales',
          path: 'Sales',
          admins: [sophie],
          helpdesk: [],
          readers: [],
        },
      ],
      groups: [
        {
          dn: 'cn=all-staff,ou=groups,dc=example,dc=com',
          organizations: [sales],
        },
      ],
      truncated: false,
    });
    const answer = await readDelegations(call, '/api', {});
    expect(asked).to.deep.equal([
      `/api/v1/authz/delegations?limit=${DELEGATIONS_LIMIT}`,
    ]);
    expect(answer).to.deep.equal({
      organizations: [
        {
          dn: sales,
          name: 'Sales',
          path: 'Sales',
          admins: [sophie],
          helpdesk: [],
          readers: [],
        },
      ],
      groups: [
        {
          dn: 'cn=all-staff,ou=groups,dc=example,dc=com',
          organizations: [sales],
        },
      ],
      effective: undefined,
      enclosing: false,
      truncated: false,
    });
  });

  it('should read the chain of an entry, its effective roles and what lies above', async () => {
    const entry = 'uid=alice,ou=users,dc=example,dc=com';
    const { call, asked } = answering({
      // A role the server leaves out is none
      organizations: [{ dn: sales, admins: [sophie] }],
      groups: [],
      effective: { admins: [sophie] },
      enclosing: true,
      truncated: true,
    });
    const answer = await readDelegations(call, '/api', { entry });
    expect(asked).to.deep.equal([
      `/api/v1/authz/delegations?entry=${encodeURIComponent(entry)}`,
    ]);
    expect(answer.organizations[0]).to.include({ dn: sales });
    expect(answer.organizations[0].helpdesk).to.deep.equal([]);
    expect(answer.effective).to.deep.equal({
      admins: [sophie],
      helpdesk: [],
      readers: [],
    });
    expect(answer.enclosing).to.equal(true);
    expect(answer.truncated).to.equal(true);
  });

  it('should read an empty answer as no one', async () => {
    const answer = await readDelegations(answering(null).call, '/api');
    expect(answer).to.deep.equal({
      organizations: [],
      groups: [],
      effective: undefined,
      enclosing: false,
      truncated: false,
    });
  });

  it('should name the strongest role an account holds, whatever the case of its DN', () => {
    const holders = {
      admins: [admin],
      helpdesk: [sophie],
      readers: [sophie, 'uid=iris,ou=users,dc=example,dc=com'],
    };
    expect(roleOf(holders, admin.toUpperCase())).to.equal('admins');
    expect(roleOf(holders, sophie)).to.equal('helpdesk');
    expect(roleOf(holders, 'uid=iris, ou=users,dc=example,dc=com')).to.equal(
      'readers'
    );
    expect(roleOf(holders, 'uid=bob,ou=users,dc=example,dc=com')).to.equal(
      undefined
    );
  });
});
