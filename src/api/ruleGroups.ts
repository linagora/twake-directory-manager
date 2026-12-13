/**
 * ldap-rest's `core/ldap/ruleGroups` (2.10.0), as its configuration names it
 * (`features.ruleGroups`): a group whose members follow a rule, held as one
 * JSON attribute of the group, the members computed and kept by the server
 * (#428). The console writes the rule with the group, reads it back to say it
 * in words, and asks the server which accounts a rule selects before saving
 * it. The rule's validation, its rights and its members are the server's.
 *
 * @module twake-directory-manager/api/ruleGroups
 */

import { entryValue } from '../format';
import type { Entry, Refusal } from '../types';

/** The fields a condition reads, as the server names them. */
export const RULE_FIELDS = [
  'organization',
  'position',
  'personalTitle',
  'state',
  'mailDomain',
] as const;
export type RuleField = (typeof RULE_FIELDS)[number];

export interface RuleCondition {
  field: RuleField;
  value: string;
  /** Organization only: the organizations below it match too */
  subOrganizations?: boolean;
}

/** A rule, in the one form the server takes and stores. */
export interface MembershipRule {
  match: 'all' | 'any';
  conditions: RuleCondition[];
  /** Accounts that are members whatever the conditions say; kept, not edited */
  include?: string[];
  /** Accounts that are never members; kept, not edited */
  exclude?: string[];
}

/** What `features.ruleGroups` says. */
export interface RuleGroupsFeature {
  enabled?: boolean;
  /** The group attribute holding the rule */
  attribute?: string;
  /** The plural name of the accounts' entity a rule selects from */
  accounts?: string;
  recomputeInterval?: number;
  /** The fields the accounts' schema allows, with their attribute */
  fields?: Partial<Record<RuleField, { attribute: string; states?: string[] }>>;
  limits?: { conditions?: number; accounts?: number; value?: number };
  endpoints?: { preview?: string };
}

/** The accounts a rule selects, as the caller reads the directory. */
export interface RulePreview {
  count: number;
  entries: { dn: string; id: string; displayName?: string; mail?: string }[];
}

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/** The most conditions a rule holds when the server does not say. */
const CONDITIONS = 20;

/**
 * A rule written as the server stores it: one spelling for one rule, so that
 * a rule left as it was is told from a changed one and not sent again — a
 * rule sent is judged again, and refused to whoever may not save it.
 *
 * @param rule the rule
 * @returns its JSON
 */
export function serializeRule(rule: MembershipRule): string {
  return JSON.stringify({
    match: rule.match,
    conditions: rule.conditions.map(c => ({
      field: c.field,
      value: c.value,
      ...(c.subOrganizations ? { subOrganizations: true } : {}),
    })),
    ...(rule.include?.length ? { include: rule.include } : {}),
    ...(rule.exclude?.length ? { exclude: rule.exclude } : {}),
  });
}

/** What a failed request carries: its status, words and refusal. */
function failure(err: unknown): {
  status?: number;
  message: string;
  refusal?: Refusal;
} {
  const { status, message, refusal } = (err ?? {}) as {
    status?: number;
    message?: string;
    refusal?: Refusal;
  };
  return { status, message: String(message ?? ''), refusal };
}

/**
 * Whether a refusal is the server's of a hand edit of a rule group's
 * members: a `409` coded `ruleGroupMembers` (ldap-rest 2.13.0). Another
 * `409` of the members (the last member of a group without a placeholder)
 * carries no code.
 *
 * @param err what the request threw
 */
export function ruleConflict(err: unknown): boolean {
  return failure(err).refusal?.code === 'ruleGroupMembers';
}

/**
 * The server's refusal of the rule itself, when it is one: `invalidRule`,
 * with the condition at fault when it names one, or `ruleMatchesNone` (a rule
 * selecting no account, for a group that cannot be empty). Or a `400`
 * naming the rule's attribute, which carries no code: the server's check of
 * an attribute a deployment declares read-only or computed
 * (`Attribute "twakeMembershipRule" is read-only and cannot be set`).
 *
 * @param err what the request threw
 * @param attribute the group attribute holding the rule
 * @returns the condition at fault, counted from 1, if any; none for another
 *   refusal
 */
export function ruleFault(
  err: unknown,
  attribute?: string
): { condition?: number } | undefined {
  const { status, message, refusal } = failure(err);
  if (refusal?.code === 'invalidRule')
    return refusal.condition ? { condition: refusal.condition } : {};
  if (refusal?.code === 'ruleMatchesNone') return {};
  if (refusal || status !== 400 || !attribute) return undefined;
  return message.toLowerCase().includes(`"${attribute.toLowerCase()}"`)
    ? {}
    : undefined;
}

/** A stored rule read back, or undefined when it is not one. */
function parseRule(raw: string): MembershipRule | undefined {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }
  const rule = value as Partial<MembershipRule> | null;
  if (
    !rule ||
    (rule.match !== 'all' && rule.match !== 'any') ||
    !Array.isArray(rule.conditions) ||
    !rule.conditions.every(
      c =>
        RULE_FIELDS.includes(c?.field) &&
        typeof c.value === 'string' &&
        (c.subOrganizations === undefined ||
          typeof c.subOrganizations === 'boolean')
    )
  )
    return undefined;
  const list = (dns: unknown): string[] | undefined =>
    Array.isArray(dns) ? dns.map(String) : undefined;
  return {
    match: rule.match,
    conditions: rule.conditions.map(c => ({ ...c })),
    include: list(rule.include),
    exclude: list(rule.exclude),
  };
}

/** The rule groups' attribute and preview; none until the configuration is read. */
export class RuleRoutes {
  private feature?: RuleGroupsFeature;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the feature from the configuration's `features.ruleGroups`.
   *
   * @param feature it, none for a server without the plugin
   */
  discover(feature?: RuleGroupsFeature): void {
    this.feature =
      feature?.enabled === true &&
      feature.attribute &&
      feature.endpoints?.preview &&
      RULE_FIELDS.some(field => feature.fields?.[field])
        ? feature
        : undefined;
  }

  /** Whether the server keeps groups from rules: nothing is offered otherwise. */
  get served(): boolean {
    return !!this.feature;
  }

  /** The group attribute holding the rule. */
  get attribute(): string | undefined {
    return this.feature?.attribute;
  }

  /** The plural name of the accounts' entity a rule selects from. */
  get accounts(): string | undefined {
    return this.feature?.accounts;
  }

  /** The fields a condition may read, in the server's order. */
  fields(): RuleField[] {
    return RULE_FIELDS.filter(field => this.feature?.fields?.[field]);
  }

  /** The account attribute a field reads. */
  fieldAttribute(field: RuleField): string | undefined {
    return this.feature?.fields?.[field]?.attribute;
  }

  /** The named states a `state` condition takes. */
  states(): string[] {
    return this.feature?.fields?.state?.states ?? [];
  }

  /** The most conditions a rule holds. */
  get maxConditions(): number {
    return this.feature?.limits?.conditions ?? CONDITIONS;
  }

  /**
   * Whether a group holds a rule, read or not: its members are the server's.
   *
   * @param entry the group, as read
   */
  holdsRule(entry: Entry | undefined): boolean {
    const attribute = this.attribute;
    if (!attribute) return false;
    const value = entryValue(entry, attribute);
    return [value ?? []].flat().some(Boolean);
  }

  /**
   * The rule a group holds, when it holds one the console can read.
   *
   * @param entry the group, as read
   */
  ruleOf(entry: Entry | undefined): MembershipRule | undefined {
    const attribute = this.attribute;
    if (!attribute) return undefined;
    const raw = [entryValue(entry, attribute) ?? []].flat()[0];
    return raw ? parseRule(raw) : undefined;
  }

  /**
   * The accounts a rule selects, as the caller reads the directory: their
   * count and the first ones. Nothing is saved; an invalid rule is refused
   * with `400`, its message saying why.
   *
   * @param rule the rule
   * @param limit the most accounts listed
   */
  async preview(rule: MembershipRule, limit: number): Promise<RulePreview> {
    const path = this.feature?.endpoints?.preview;
    if (!path) throw new Error('The server keeps no group from a rule');
    const answer = await this.call<Partial<RulePreview>>(path, {
      method: 'POST',
      body: `{"rule":${serializeRule(rule)},"limit":${limit}}`,
    });
    return { count: answer.count ?? 0, entries: answer.entries ?? [] };
  }
}
