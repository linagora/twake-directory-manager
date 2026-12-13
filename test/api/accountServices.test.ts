/**
 * The routes of an account's Twake services (src/api/accountServices.ts,
 * #420): taken from `features.accountServices` only, the account named by
 * its uid in them, an answer that is no status left out.
 */
import { expect } from 'chai';

import {
  type AccountServicesFeature,
  ServiceRoutes,
} from '../../src/api/accountServices';

const feature: AccountServicesFeature = {
  enabled: true,
  services: ['mail', 'calendar', 'workplace'],
  endpoints: {
    list: '/dm/v1/users/:id/services',
    setup: '/dm/v1/users/:id/services/:service/setup',
  },
};

/** The routes over one answer, and what they asked. */
function routes(answer: unknown): {
  services: ServiceRoutes;
  asked: { path: string; method?: string }[];
} {
  const asked: { path: string; method?: string }[] = [];
  const services = new ServiceRoutes(
    <T>(path: string, init?: RequestInit): Promise<T> => {
      asked.push({ path, method: init?.method });
      return Promise.resolve(answer as T);
    }
  );
  services.discover(feature);
  return { services, asked };
}

describe('api/accountServices', () => {
  it('should be served only as the configuration advertises it', () => {
    const services = new ServiceRoutes(() => Promise.reject(new Error('none')));
    expect(services.served).to.equal(false);
    services.discover(feature);
    expect(services.served).to.equal(true);
    expect(services.setsUp).to.equal(true);
    for (const told of [
      undefined,
      { ...feature, enabled: false },
      { ...feature, endpoints: {} },
      { ...feature, endpoints: { list: '/dm/v1/services' } },
    ]) {
      services.discover(told);
      expect(services.served, JSON.stringify(told)).to.equal(false);
      expect(services.setsUp, JSON.stringify(told)).to.equal(false);
    }
    services.discover({
      ...feature,
      endpoints: { list: feature.endpoints?.list },
    });
    expect(services.served).to.equal(true);
    expect(services.setsUp).to.equal(false);
  });

  it('should read the services at the route advertised, by the uid', async () => {
    const { services, asked } = routes([
      { service: 'mail', state: 'ready' },
      { service: 'workplace', state: 'ready', url: 'https://a.example.org' },
      { state: 'ready' },
      null,
    ]);
    expect(await services.read('jean d/arc')).to.deep.equal([
      { service: 'mail', state: 'ready' },
      { service: 'workplace', state: 'ready', url: 'https://a.example.org' },
    ]);
    expect(asked).to.deep.equal([
      { path: '/dm/v1/users/jean%20d%2Farc/services', method: undefined },
    ]);
  });

  it('should refuse an answer to the list that is no list', async () => {
    let failed: unknown;
    await routes({ error: 'odd' })
      .services.read('alice')
      .catch(err => {
        failed = err;
      });
    expect((failed as Error).message).to.equal(
      'The server answered no list of services'
    );
  });

  it('should put the service in the setup route before the identifier', async () => {
    const { services, asked } = routes({ service: 'mail', state: 'ready' });
    await services.setup('a:service', 'mail');
    expect(asked[0].path).to.equal(
      '/dm/v1/users/a%3Aservice/services/mail/setup'
    );
  });

  it('should post the setup of one service, and answer its status', async () => {
    const { services, asked } = routes({ service: 'calendar', state: 'ready' });
    expect(await services.setup('alice', 'calendar')).to.deep.equal({
      service: 'calendar',
      state: 'ready',
    });
    expect(asked).to.deep.equal([
      { path: '/dm/v1/users/alice/services/calendar/setup', method: 'POST' },
    ]);
  });

  it('should refuse an answer to a setup that is no status', async () => {
    let failed: unknown;
    await routes({})
      .services.setup('alice', 'mail')
      .catch(err => {
        failed = err;
      });
    expect((failed as Error).message).to.equal('The server answered no status');
  });

  it('should ask nothing of a server that does not advertise it', async () => {
    const services = new ServiceRoutes(() =>
      Promise.reject(new Error('asked'))
    );
    const failures = await Promise.all([
      services.read('alice').catch((err: Error) => err.message),
      services.setup('alice', 'mail').catch((err: Error) => err.message),
    ]);
    expect(failures).to.deep.equal([
      'The server tells no account service',
      'The server sets up no service',
    ]);
  });
});
