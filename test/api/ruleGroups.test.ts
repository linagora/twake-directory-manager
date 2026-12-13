/**
 * What the console reads of ldap-rest's rule groups (src/api/ruleGroups.ts,
 * #428): the feature, a stored rule, and the server's refusal of a hand edit.
 */
import { expect } from 'chai';

import {
  RuleRoutes,
  ruleConflict,
  ruleFault,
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

  it('should take a 409 for a rule group’s refusal only by its code', () => {
    const error = (status: number, message: string, code?: string): Error =>
      Object.assign(new Error(message), {
        status,
        ...(code ? { refusal: { code, attribute: 'member' } } : {}),
      });
    expect(
      ruleConflict(
        error(
          409,
          'The members of cn=x are computed by the server from its rule',
          'ruleGroupMembers'
        )
      )
    ).to.equal(true);
    // The sentence alone is not read.
    expect(
      ruleConflict(
        error(
          409,
          'The members of cn=x are computed by the server from its rule'
        )
      )
    ).to.equal(false);
    expect(
      ruleConflict(error(409, 'Cannot remove a, the last member of cn=x'))
    ).to.equal(false);
    expect(
      ruleConflict(error(400, 'Invalid membership rule', 'invalidRule'))
    ).to.equal(false);
    expect(ruleConflict(undefined)).to.equal(false);
  });

  it('should take a refusal of the rule by its code, with the condition it names', () => {
    const error = (
      status: number,
      message: string,
      refusal?: Record<string, unknown>
    ): Error => Object.assign(new Error(message), { status, refusal });
    expect(
      ruleFault(
        error(400, 'Invalid membership rule: "nowhere" is not a domain name', {
          code: 'invalidRule',
          condition: 2,
          field: 'mailDomain',
          value: 'nowhere',
        })
      )
    ).to.deep.equal({ condition: 2 });
    expect(
      ruleFault(
        error(400, 'twakeMembershipRule holds one rule', {
          code: 'invalidRule',
          attribute: 'twakeMembershipRule',
        })
      )
    ).to.deep.equal({});
    expect(
      ruleFault(
        error(
          400,
          'No account matches the rule, and a group cannot be empty without --group-dummy-user',
          { code: 'ruleMatchesNone' }
        )
      )
    ).to.deep.equal({});
    // The sentence alone is not read.
    expect(
      ruleFault(error(400, 'Invalid membership rule: x'), 'twakeMembershipRule')
    ).to.equal(undefined);
    expect(ruleFault(error(409, 'x', { code: 'ruleGroupMembers' }))).to.equal(
      undefined
    );
    expect(ruleFault(undefined)).to.equal(undefined);
  });

  it('should take a refusal of the rule’s attribute as read-only or computed', () => {
    const refused = (refusal?: Record<string, unknown>): Error =>
      Object.assign(
        new Error(
          'Attribute "twakeMembershipRule" is computed by the server and cannot be set'
        ),
        { status: 400, refusal }
      );
    const attribute = 'twakeMembershipRule';
    expect(
      ruleFault(refused({ code: 'generated', attribute }), attribute)
    ).to.deep.equal({});
    expect(
      ruleFault(
        refused({ code: 'readOnly', attribute: 'TwakeMembershipRule' }),
        attribute
      )
    ).to.deep.equal({});
    expect(ruleFault(refused({ code: 'readOnly', attribute }))).to.equal(
      undefined
    );
    expect(
      ruleFault(refused({ code: 'generated', attribute: 'mail' }), attribute)
    ).to.equal(undefined);
    // The sentence alone, or another code, is not the rule's.
    expect(ruleFault(refused(), attribute)).to.equal(undefined);
    expect(
      ruleFault(refused({ code: 'unique', attribute }), attribute)
    ).to.equal(undefined);
  });
});
