/**
 * Which cards offer _Services_ (src/console/services.ts, #420): an account
 * only, named by its uid; and to whom _Set up again_. Each case differs from
 * one offering it by one thing, so that each check is the one refusing it.
 */
import { expect } from 'chai';

import { ServiceRoutes } from '../../src/api/accountServices';
import type { ConsoleContext } from '../../src/console/context';
import { servicesSection } from '../../src/console/services';
import { Translator } from '../../src/i18n';
import type { EntityDescriptor, Entry } from '../../src/types';

/** An entity holding a password, as the users are. */
const accounts: EntityDescriptor = {
  key: 'users',
  pluralName: 'users',
  singularName: 'user',
  mainAttribute: 'uid',
  base: 'ou=users,dc=example,dc=com',
  schema: { attributes: {} },
  endpoint: '/api/v1/ldap/users',
  kind: 'flat',
  password: 'userPassword',
};

const alice: Entry = {
  dn: 'uid=alice,ou=users,dc=example,dc=com',
  uid: 'alice',
};

/** A console whose server tells the services, and the paths it asked. */
function served(setup = true): { ctx: ConsoleContext; asked: string[] } {
  const asked: string[] = [];
  const services = new ServiceRoutes(<T>(path: string): Promise<T> => {
    asked.push(path);
    return Promise.resolve([] as T);
  });
  services.discover({
    enabled: true,
    endpoints: {
      list: '/api/v1/users/:id/services',
      ...(setup ? { setup: '/api/v1/users/:id/services/:service/setup' } : {}),
    },
  });
  const ctx = {
    api: { services },
    translator: () => new Translator('en'),
    toast: () => undefined,
    report: () => undefined,
  } as unknown as ConsoleContext;
  return { ctx, asked };
}

/** The setup the section was given, if any. */
const setupOf = (section: unknown): unknown =>
  (section as { options: { setup?: unknown } }).options.setup;

describe('console/services', () => {
  it('should offer the section on an account, read by its uid', async () => {
    const { ctx, asked } = served();
    const section = servicesSection(ctx, accounts, alice, false, true);
    expect(section).to.not.equal(undefined);
    await (
      section as unknown as { options: { load(): Promise<unknown> } }
    ).options.load();
    expect(asked).to.deep.equal(['/api/v1/users/alice/services']);
  });

  it('should leave it out of reference data holding a password', () => {
    expect(servicesSection(served().ctx, accounts, alice, true, true)).to.equal(
      undefined
    );
  });

  it('should leave it out of an entity holding no password, and of groups', () => {
    const { ctx } = served();
    expect(
      servicesSection(
        ctx,
        { ...accounts, password: undefined },
        alice,
        false,
        true
      )
    ).to.equal(undefined);
    expect(
      servicesSection(ctx, { ...accounts, kind: 'group' }, alice, false, true)
    ).to.equal(undefined);
  });

  it('should leave it out of an entry without a uid', () => {
    expect(
      servicesSection(served().ctx, accounts, { dn: alice.dn }, false, true)
    ).to.equal(undefined);
  });

  it('should offer Set up again to a writer only, where the server sets up', () => {
    expect(
      setupOf(servicesSection(served().ctx, accounts, alice, false, true))
    ).to.be.a('function');
    expect(
      setupOf(servicesSection(served().ctx, accounts, alice, false, false))
    ).to.equal(undefined);
    expect(
      setupOf(servicesSection(served(false).ctx, accounts, alice, false, true))
    ).to.equal(undefined);
  });
});
