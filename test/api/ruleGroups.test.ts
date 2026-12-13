/**
 * What the console reads of ldap-rest's rule groups (src/api/ruleGroups.ts,
 * #428): the feature, a stored rule, and the server's refusal of a hand edit.
 */
import { expect } from 'chai';

import {
  RuleRoutes,
  ruleConflict,
  ruleInvalid,
  serializeRule,
} from '../../src/api/ruleGroups';

const call = <T>(): Promise<T> => Promise.reject(new Error('not asked'));

describe('api/ruleGroups', () => {
  it('should serve nothing without the attribute, the preview or a field', () => {
    const routes = new RuleRoutes(call);
    const feature = {
      enabled: true,
      attribute: 'twakeMembershipRule',
      fields: { state: { attribute: 'twakeAccountStatus', states: ['a'] } },
      endpoints: { preview: '/api/v1/ldap/groups/rule-preview' },
    };
    routes.discover(feature);
    expect(routes.served).to.equal(true);
    expect(routes.fields()).to.deep.equal(['state']);
    expect(routes.states()).to.deep.equal(['a']);
    expect(routes.maxConditions).to.equal(20);
    for (const without of [
      { ...feature, enabled: false },
      { ...feature, attribute: undefined },
      { ...feature, endpoints: {} },
      { ...feature, fields: {} },
      undefined,
    ]) {
      routes.discover(without);
      expect(routes.served).to.equal(false);
      expect(routes.holdsRule({ twakeMembershipRule: '{}' })).to.equal(false);
    }
  });

  it('should read a stored rule, and tell one it cannot read from none', () => {
    const routes = new RuleRoutes(call);
    routes.discover({
      enabled: true,
      attribute: 'twakeMembershipRule',
      fields: { mailDomain: { attribute: 'mail' } },
      endpoints: { preview: '/p' },
    });
    const rule = {
      match: 'any' as const,
      conditions: [{ field: 'mailDomain' as const, value: 'example.com' }],
    };
    // Whatever case the directory spells the attribute in.
    const entry = { twakemembershiprule: serializeRule(rule) };
    expect(routes.holdsRule(entry)).to.equal(true);
    expect(serializeRule(routes.ruleOf(entry)!)).to.equal(serializeRule(rule));
    for (const raw of [
      'not json',
      '{"match":"some","conditions":[]}',
      '{"match":"all","conditions":[{"field":"colour","value":"x"}]}',
    ]) {
      expect(routes.holdsRule({ twakeMembershipRule: raw })).to.equal(true);
      expect(routes.ruleOf({ twakeMembershipRule: raw })).to.equal(undefined);
    }
    expect(routes.holdsRule({ cn: 'staff' })).to.equal(false);
  });

  it('should take a 409 for a rule group’s refusal only when it speaks of the rule', () => {
    const error = (status: number, message: string): Error =>
      Object.assign(new Error(message), { status });
    expect(
      ruleConflict(
        error(
          409,
          'The members of cn=x are computed by the server from its rule'
        )
      )
    ).to.equal(true);
    expect(
      ruleConflict(error(409, 'Cannot remove a, the last member of cn=x'))
    ).to.equal(false);
    expect(ruleConflict(error(400, 'Invalid membership rule'))).to.equal(false);
    expect(
      ruleConflict(error(409, 'The rule of cn=x was changed meanwhile'))
    ).to.equal(false);
    expect(ruleConflict(undefined)).to.equal(false);
  });

  it('should take a 400 for a refusal of the rule only in the server’s words for it', () => {
    const error = (status: number, message: string): Error =>
      Object.assign(new Error(message), { status });
    expect(
      ruleInvalid(
        error(
          400,
          'Invalid membership rule: "conditions" must be a non-empty array'
        )
      )
    ).to.equal(true);
    expect(
      ruleInvalid(
        error(
          400,
          'No account matches the rule, and a group cannot be empty without --group-dummy-user'
        )
      )
    ).to.equal(true);
    expect(ruleInvalid(error(400, 'Password rule not met'))).to.equal(false);
    const computed = (name: string): Error =>
      error(
        400,
        `Attribute "${name}" is computed by the server and cannot be set`
      );
    expect(
      ruleInvalid(computed('twakeMembershipRule'), 'twakeMembershipRule')
    ).to.equal(true);
    expect(
      ruleInvalid(
        error(400, 'twakeMembershipRule holds one rule'),
        'twakeMembershipRule'
      )
    ).to.equal(true);
    expect(ruleInvalid(computed('twakeMembershipRule'))).to.equal(false);
    expect(ruleInvalid(computed('mail'), 'twakeMembershipRule')).to.equal(
      false
    );
    expect(ruleInvalid(error(409, 'Invalid membership rule: x'))).to.equal(
      false
    );
  });
});
