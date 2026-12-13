/**
 * The groups whose members follow a rule (#428), as the console meets them:
 * _Membership_ in a group's form, its rule put into what the form saves and
 * its refusal said under it; the rule in words on the group's card.
 *
 * @module twake-directory-manager/console/ruleGroups
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import {
  ruleFault,
  serializeRule,
  type MembershipRule,
  type RuleCondition,
  type RuleField,
  type RulePreview,
} from '../api/ruleGroups';
import { stateLabel } from '../components/EntityDetail';
import { RuleEditor, type OrganizationChoices } from '../components/RuleEditor';
import { attributeLabel, dnPath, pointerLabel, rdnValue } from '../format';
import type { EntityDescriptor, Entry } from '../types';
import type { ConsoleContext } from './context';
import { moveTargets } from './targets';

/** The accounts' entity a rule selects from, as the server names it. */
function accountsOf(ctx: ConsoleContext): EntityDescriptor | undefined {
  const name = ctx.api.rules.accounts;
  return ctx.entities().find(entity => entity.pluralName === name);
}

/** What a field is called: the label of the account attribute it reads. */
function fieldLabel(ctx: ConsoleContext, field: RuleField): string {
  if (field === 'mailDomain') return ctx.t('rule.mailDomain');
  const name = ctx.api.rules.fieldAttribute(field) ?? field;
  const attr = accountsOf(ctx)?.schema.attributes[name];
  return attributeLabel(name, attr, ctx.translator().language);
}

/** An organization by its path, as the banner and the pickers name it. */
function organizationName(ctx: ConsoleContext, dn: string): string {
  return dnPath(
    dn,
    ctx.api.organizationRoot,
    ctx.api.organizationPathSeparator
  );
}

/** A state by the name Change state, the card and the lists give it. */
function stateName(ctx: ConsoleContext, state: string): string {
  const accounts = accountsOf(ctx);
  const name = ctx.api.rules.fieldAttribute('state');
  const dn = name ? accounts?.schema.attributes[name]?.states?.[state] : '';
  return (
    (dn && pointerLabel(ctx.entities(), dn, ctx.translator().language)) ||
    stateLabel(ctx.translator(), state)
  );
}

/** One condition in words: _Department is Sales, sub-organizations included_. */
function conditionWords(ctx: ConsoleContext, condition: RuleCondition): string {
  const { field, value } = condition;
  const shown =
    field === 'organization'
      ? organizationName(ctx, value)
      : field === 'state'
        ? stateName(ctx, value)
        : field === 'mailDomain'
          ? value
          : (pointerLabel(ctx.entities(), value, ctx.translator().language) ??
            rdnValue(value));
  return ctx.t(condition.subOrganizations ? 'rule.isWithin' : 'rule.is', {
    field: fieldLabel(ctx, field),
    value: shown,
  });
}

/**
 * What a group's card says of its rule: _Members from a rule: Department is
 * Sales, sub-organizations included; Status is Active_. None for a group
 * whose members are chosen by hand.
 *
 * @param ctx the console
 * @param entity the entry's entity
 * @param entry the entry, as read
 */
export function ruleNotice(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  entry: Entry
): string | undefined {
  const { rules } = ctx.api;
  if (entity.kind !== 'group' || !rules.holdsRule(entry)) return undefined;
  return ruleWords(ctx, rules.ruleOf(entry));
}

/**
 * A rule as a group's card says it, its History too (#453): _Members from a
 * rule: …_, or _Members from a rule the console cannot read._ for one it
 * cannot.
 *
 * @param ctx the console
 * @param rule the rule, none when it could not be read
 */
export function ruleWords(
  ctx: ConsoleContext,
  rule: MembershipRule | undefined
): string {
  const { rules } = ctx.api;
  // A field the server no longer offers is one the console cannot say, as
  // its form cannot show it.
  const fields = rules.fields();
  if (!rule || rule.conditions.some(c => !fields.includes(c.field)))
    return ctx.t('rule.cardUnread');
  const conditions = rule.conditions
    .map(condition => conditionWords(ctx, condition))
    .join('; ');
  const lists = [
    rule.include?.length
      ? ctx.t('rule.included', { count: rule.include.length })
      : '',
    rule.exclude?.length
      ? ctx.t('rule.excluded', { count: rule.exclude.length })
      : '',
  ].filter(Boolean);
  const sentence = ctx.t(
    rule.match === 'any' && rule.conditions.length > 1
      ? 'rule.cardAny'
      : 'rule.card',
    { conditions }
  );
  return lists.length ? `${sentence}. ${lists.join(', ')}.` : sentence;
}

/**
 * _Membership_ in the form of a group: the editor, and what saving does
 * with it. Made for a group entity where the server keeps groups from
 * rules; none otherwise.
 */
export class RuleSection {
  /** Whether the save under way sends a rule, which a refusal may be about */
  private sent = false;

  private constructor(
    private readonly ctx: ConsoleContext,
    private readonly entity: EntityDescriptor,
    private readonly entry: Entry | undefined,
    private readonly editor: RuleEditor
  ) {}

  /**
   * The section of a group's form, where the server keeps groups from
   * rules.
   *
   * @param ctx the console
   * @param entity the entity of the form
   * @param entry the group edited; none for a new one
   */
  static of(
    ctx: ConsoleContext,
    entity: EntityDescriptor,
    entry?: Entry
  ): RuleSection | undefined {
    const { rules } = ctx.api;
    if (entity.kind !== 'group' || !rules.served) return undefined;
    const accounts = accountsOf(ctx);
    const editor = new RuleEditor({
      translator: ctx.translator(),
      report: ctx.report,
      announce: ctx.announce,
      fields: rules.fields(),
      maxConditions: rules.maxConditions,
      fieldLabel: (field): string => fieldLabel(ctx, field),
      states: rules
        .states()
        .map(state => ({ value: state, label: stateName(ctx, state) })),
      holdsRule: rules.holdsRule(entry),
      stored: rules.ruleOf(entry),
      organizationName: (dn): string => organizationName(ctx, dn),
      // Those the caller writes, as Move to… offers them: a rule naming
      // another is refused to them.
      organizations: (): Promise<OrganizationChoices> => moveTargets(ctx),
      pointers: async (field): Promise<{ dn: string; label: string }[]> => {
        const name = rules.fieldAttribute(field);
        const attr = name ? accounts?.schema.attributes[name] : undefined;
        const branch = attr?.branch?.[0];
        return branch
          ? ctx.api.pointerOptions(
              branch,
              ctx.entities(),
              ctx.translator().language
            )
          : [];
      },
      preview: (rule, limit): Promise<RulePreview> =>
        rules.preview(rule, limit),
    });
    return new RuleSection(ctx, entity, entry, editor);
  }

  /**
   * Draw the section into the form drawn in the panel's body.
   *
   * @param body the panel's body
   */
  mount(body: HTMLElement): void {
    const form = body.querySelector<HTMLElement>('form');
    if (!form) return;
    const members = roleAttribute(this.entity.schema, 'members');
    this.editor.mount(
      form,
      members
        ? form.querySelector<HTMLElement>(`[data-field="${members}"]`)
        : null
    );
  }

  /**
   * Put the rule into what the form saves: the rule when it changed, and no
   * member, which the server computes; or the rule taken away, the group
   * keeping its members, when they are chosen by hand again.
   *
   * @param values the attributes to write, changed in place
   * @param cleared the attributes to clear, changed in place
   * @returns false when the rule is not complete, said in the section
   */
  apply(values: Record<string, string | string[]>, cleared: string[]): boolean {
    const { rules } = this.ctx.api;
    const attribute = rules.attribute;
    this.sent = false;
    if (!attribute) return true;
    if (!this.editor.ruleChosen) {
      if (rules.holdsRule(this.entry)) cleared.push(attribute);
      return true;
    }
    if (!this.editor.validate()) return false;
    const members = roleAttribute(this.entity.schema, 'members');
    if (members) {
      delete values[members];
      const index = cleared.indexOf(members);
      if (index >= 0) cleared.splice(index, 1);
    }
    const rule = this.editor.rule();
    if (rule && this.editor.changed()) {
      values[attribute] = serializeRule(rule);
      this.sent = true;
    }
    return true;
  }

  /**
   * Say under the rule a refusal that is about it: the server's words for
   * an invalid one (`400`), the condition it names marked, and, when the
   * caller writes the group itself, a `403` as the rule being beyond what
   * they may save.
   *
   * @param err what the save threw
   * @param after the group as it would have been saved
   * @returns whether the refusal was said
   */
  refused(err: unknown, after: Entry): boolean {
    if (!this.sent) return false;
    const { status, message } = (err ?? {}) as {
      status?: number;
      message?: string;
    };
    const fault = ruleFault(err, this.ctx.api.rules.attribute);
    let said: string | undefined;
    if (fault) said = String(message);
    // The server judges the group and the rule apart (ADR 0009), with the
    // same 403: when the caller writes the group, the rule is what it refused.
    else if (status === 403 && this.ctx.rights().writes(this.entity, after))
      said = this.ctx.t('rule.forbidden');
    if (!said) return false;
    this.editor.refuse(said, fault?.condition);
    this.ctx.toast(this.ctx.t('refusal.seeField'), true);
    return true;
  }
}
