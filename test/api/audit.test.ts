/**
 * The History's route (src/api/audit.ts, #419): served only by a server that
 * stores the records, asked with the filters given, read page after page up
 * to a bound for the CSV file.
 */
import { expect } from 'chai';

import {
  type AuditFeature,
  type AuditRecord,
  AuditRoutes,
} from '../../src/api/audit';

const feature: AuditFeature = {
  enabled: true,
  history: true,
  retentionDays: 90,
  endpoints: { history: '/api/v1/audit' },
};

const record: AuditRecord = {
  time: '2026-12-12T10:00:00.000Z',
  actor: 'sophie.martin',
  dn: 'uid=alice,ou=users,dc=example,dc=com',
  type: 'account',
  operation: 'changed',
  deltas: {},
};

/** The routes over answers given in order, and the paths they were asked. */
function routes(answers: { entries?: AuditRecord[]; cursor?: string }[] = []): {
  audit: AuditRoutes;
  asked: URL[];
} {
  const asked: URL[] = [];
  const audit = new AuditRoutes(<T>(path: string): Promise<T> => {
    asked.push(new URL(path, 'http://server.test'));
    return Promise.resolve((answers.shift() ?? {}) as T);
  });
  audit.discover(feature);
  return { audit, asked };
}

describe('api/audit', () => {
  it('should be served only by a server that stores the records', () => {
    const audit = new AuditRoutes(() => Promise.reject(new Error('none')));
    expect(audit.served).to.equal(false);
    audit.discover(feature);
    expect(audit.served).to.equal(true);
    expect(audit.retentionDays).to.equal(90);
    // The plugin that only emits its stream, or off, serves nothing
    for (const told of [
      { ...feature, history: false },
      { ...feature, enabled: false },
      { ...feature, endpoints: {} },
      undefined,
    ]) {
      audit.discover(told);
      expect(audit.served, JSON.stringify(told)).to.equal(false);
    }
    audit.discover({ ...feature, retentionDays: undefined });
    expect(audit.retentionDays).to.equal(365);
  });

  it('should refuse to read without the route', async () => {
    const audit = new AuditRoutes(() => Promise.resolve({} as never));
    let failed: unknown;
    await audit.page({}, 10).catch((err: unknown) => (failed = err));
    expect(failed).to.be.instanceOf(Error);
  });

  it('should ask with the filters given, an organization with the ones under it', async () => {
    const { audit, asked } = routes([
      { entries: [record], cursor: '41' },
      { entries: [] },
    ]);
    const page = await audit.page(
      {
        actor: 'sophie.martin',
        operation: 'changed',
        type: 'account',
        org: 'ou=Sales,ou=organization,dc=example,dc=com',
        from: '2026-12-01T00:00:00.000Z',
        to: undefined,
      },
      50
    );
    expect(page).to.deep.equal({ records: [record], cursor: '41' });
    expect(asked[0].pathname).to.equal('/api/v1/audit');
    expect(Object.fromEntries(asked[0].searchParams)).to.deep.equal({
      actor: 'sophie.martin',
      operation: 'changed',
      type: 'account',
      org: 'ou=Sales,ou=organization,dc=example,dc=com',
      orgSubtree: 'true',
      from: '2026-12-01T00:00:00.000Z',
      limit: '50',
    });
    const next = await audit.page(
      { entry: 'uid=alice,ou=users,dc=example,dc=com' },
      20,
      '41'
    );
    expect(next).to.deep.equal({ records: [], cursor: undefined });
    expect(Object.fromEntries(asked[1].searchParams)).to.deep.equal({
      entry: 'uid=alice,ou=users,dc=example,dc=com',
      limit: '20',
      cursor: '41',
    });
  });

  it('should read page after page up to the bound, and say when it stopped short', async () => {
    const { audit, asked } = routes([
      { entries: [record, record], cursor: '8' },
      { entries: [record], cursor: '7' },
    ]);
    const read = await audit.collect({ type: 'group' }, 3);
    expect(read.records).to.have.length(3);
    expect(read.capped).to.equal(true);
    expect(asked.map(url => url.searchParams.get('limit'))).to.deep.equal([
      '3',
      '1',
    ]);
    expect(asked[1].searchParams.get('cursor')).to.equal('8');

    const whole = routes([{ entries: [record], cursor: '5' }, { entries: [] }]);
    const all = await whole.audit.collect({}, 5000);
    expect(all).to.deep.equal({ records: [record], capped: false });
    expect(whole.asked[0].searchParams.get('limit')).to.equal('1000');
  });
});
