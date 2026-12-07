/**
 * Which deletes the trash keeps, as the console says it in the delete
 * question (src/api/trash.ts, #423).
 */
import { expect } from 'chai';

import { type TrashFeature, TrashRoutes } from '../../src/api/trash';

const endpoints = {
  list: '/api/v1/trash',
  restore: '/api/v1/trash/:id/restore',
  purge: '/api/v1/trash/:id',
};

/** The routes, the server saying this of its trash. */
const routes = (feature: TrashFeature | undefined): TrashRoutes => {
  const trash = new TrashRoutes(() => Promise.reject(new Error('no call')));
  trash.discover(feature);
  return trash;
};

describe('api/trash', () => {
  it('should keep what is under a watched branch only', () => {
    const trash = routes({
      endpoints,
      watchedBases: ['ou=users,dc=example,dc=com'],
    });
    expect(trash.keeps('uid=jdoe,ou=users,dc=example,dc=com')).to.be.true;
    expect(trash.keeps('cn=team,ou=groups,dc=example,dc=com')).to.be.false;
  });

  it('should keep everything but its own branch when no branch is named', () => {
    const trash = routes({
      endpoints,
      base: 'ou=trash,dc=example,dc=com',
      watchedBases: [],
    });
    expect(trash.keeps('cn=team,ou=groups,dc=example,dc=com')).to.be.true;
    expect(trash.keeps('uid=jdoe,ou=trash,dc=example,dc=com')).to.be.false;
  });

  it('should promise nothing when the server does not say what it keeps', () => {
    expect(routes({ endpoints }).keeps('uid=jdoe,ou=users,dc=example,dc=com'))
      .to.be.false;
    expect(
      routes({ watchedBases: [] }).keeps('uid=jdoe,ou=users,dc=example,dc=com')
    ).to.be.false;
    expect(routes(undefined).served).to.be.false;
  });
});
