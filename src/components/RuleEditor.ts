/**
 * _Membership_ in a group's form (#428): its members chosen by hand, as
 * before, or from a rule the server keeps them from — "all" or "any" of
 * conditions on the accounts' organization, position, title, state or mail
 * domain, the fields the server advertises. _Check_ asks the server which
 * accounts the rule selects. The section is drawn into the form the
 * schema-driven `EntityForm` drew, between its fields and its buttons: the
 * rule is one attribute the form would otherwise show as a text box.
 *
 * Nothing is decided here about who may save a rule, nor whether it is
 * valid: the server judges both when the group is saved, and its refusal is
 * said in the section.
 *
 * @module twake-directory-manager/components/RuleEditor
 */

import type {
  MembershipRule,
  RuleCondition,
  RuleField,
  RulePreview,
} from '../api/ruleGroups';
import { ruleFault, serializeRule } from '../api/ruleGroups';
import type { GroupAnswer } from './GroupPicker';
import { GroupPicker, type GroupChoice } from './GroupPicker';
import { SEARCH_MINIMUM } from './EntityList';
import { rdnValue } from '../format';
import type { Translator } from '../i18n';
import { background, type Reporter } from '../shared/background';
import { html, render, type SafeHtml } from '../shared/html';
import type { Announce } from '../ui/announce';

/** The entries a select offers: an organization, a position, a title. */
type Choice = { dn: string; label: string };

/** The organizations offered, as Move to… finds them (`console/targets`). */
export type OrganizationChoices =
  { listed: Choice[] } | { search: (query: string) => Promise<GroupAnswer> };

/** The accounts a preview names. */
const PREVIEW_NAMES = 5;

/** The id of the paragraph saying a refusal of the rule */
const ERROR = 'dc-rule-error';

/** Mark a condition's value invalid, described by the refusal under the rule. */
function markInvalid(control: HTMLElement | null | undefined): void {
  if (!control) return;
  control.setAttribute('aria-invalid', 'true');
  control.setAttribute(
    'aria-describedby',
    `${control.getAttribute('aria-describedby') ?? ''} ${ERROR}`.trim()
  );
}

export interface RuleEditorOptions {
  translator: Translator;
  report?: Reporter;
  announce?: Announce;
  /** The fields a condition may read, those the server advertises */
  fields: RuleField[];
  /** The most conditions a rule holds */
  maxConditions: number;
  /** What a field is called: the accounts' schema label, or the console's words */
  fieldLabel(field: RuleField): string;
  /** The states a `state` condition names, labelled as the console labels them */
  states: { value: string; label: string }[];
  /** Whether the group edited holds a rule, read or not */
  holdsRule: boolean;
  /** The rule it holds, when the console can read it */
  stored?: MembershipRule;
  /** An organization by its path */
  organizationName(dn: string): string;
  /** The organizations a condition may name: those the caller writes */
  organizations(): Promise<OrganizationChoices>;
  /** The entries a position or a title condition may name */
  pointers(field: RuleField): Promise<Choice[]>;
  /** The accounts a rule selects, from the server */
  preview(rule: MembershipRule, limit: number): Promise<RulePreview>;
}

/** What the conditions are read against, once loaded. */
interface Loaded {
  organizations?: OrganizationChoices;
  /** Why the organizations could not be read */
  organizationsFailed?: string;
  pointers: Map<RuleField, Choice[] | string>;
}

export class RuleEditor {
  private readonly options: RuleEditorOptions;
  /** Whether the members come from a rule */
  private fromRule: boolean;
  private match: 'all' | 'any';
  private conditions: RuleCondition[];
  private root: HTMLElement | null = null;
  /** The members field of the form, hidden while a rule decides them */
  private members: HTMLElement | null = null;
  private loaded?: Promise<Loaded>;
  private data?: Loaded;
  /** A preview answered after a later change is dropped */
  private generation = 0;
  /**
   * The group holds a rule the console cannot show: not in the form it
   * knows, or on a field the server no longer offers. It is kept as it is,
   * never rewritten; only _Chosen by hand_ changes it.
   */
  private readonly unreadable: boolean;
  /** The stored rule, as it would be sent: what a rule kept is told by */
  private readonly storedJson?: string;

  constructor(options: RuleEditorOptions) {
    this.options = options;
    const { stored } = options;
    this.unreadable =
      options.holdsRule &&
      (!stored ||
        stored.conditions.some(c => !options.fields.includes(c.field)));
    this.storedJson = stored && serializeRule(stored);
    this.fromRule = options.holdsRule;
    this.match = stored?.match ?? 'all';
    this.conditions = stored?.conditions.map(c => ({ ...c })) ?? [];
  }

  /** Whether the members come from a rule, as the form says now. */
  get ruleChosen(): boolean {
    return this.fromRule;
  }

  /**
   * The rule the form holds, the stored lists kept; none by hand, nor for a
   * rule the console cannot show, which is kept.
   */
  rule(): MembershipRule | undefined {
    if (!this.fromRule || this.unreadable) return undefined;
    const { stored } = this.options;
    return {
      match: this.match,
      conditions: this.conditions.map(c => ({
        field: c.field,
        // The server lowercases a domain: one typed otherwise would read as
        // a change at every save.
        value:
          c.field === 'mailDomain'
            ? c.value.trim().toLowerCase()
            : c.value.trim(),
        ...(c.field === 'organization' && c.subOrganizations
          ? { subOrganizations: true }
          : {}),
      })),
      ...(stored?.include?.length ? { include: stored.include } : {}),
      ...(stored?.exclude?.length ? { exclude: stored.exclude } : {}),
    };
  }

  /** Whether the rule differs from the one stored: only then is it sent. */
  changed(): boolean {
    const rule = this.rule();
    return !!rule && serializeRule(rule) !== this.storedJson;
  }

  /**
   * Whether the rule may be sent: every condition holds a value. Said in
   * the section when it may not, the focus taken there.
   */
  validate(): boolean {
    const rule = this.rule();
    if (!rule) return true;
    const empty = rule.conditions.findIndex(c => !c.value);
    if (rule.conditions.length > 0 && empty < 0) {
      this.refuse('');
      return true;
    }
    this.refuse(this.options.translator.t('rule.incomplete'));
    const controls = this.valueControls();
    rule.conditions.forEach((condition, index) => {
      if (!condition.value) markInvalid(controls[index]);
    });
    controls[Math.max(empty, 0)]?.focus();
    return false;
  }

  /** The value of each condition: its select or text, or its picker's search. */
  private valueControls(): (HTMLElement | null)[] {
    return Array.from(
      this.root?.querySelectorAll<HTMLElement>('[data-rule-row]') ?? []
    ).map(row =>
      row.querySelector<HTMLElement>(
        '[data-rule-value], [data-rule-picker] input'
      )
    );
  }

  /**
   * Say a refusal of the rule under it, the server's or the form's, in place
   * of the one said before; an empty one clears it.
   *
   * @param message what to say
   * @param condition the condition at fault, counted from 1, when the
   *   server names one: its value is marked and focused
   */
  refuse(message: string, condition?: number): void {
    const error = this.root?.querySelector<HTMLElement>('[data-rule-error]');
    if (!error) return;
    this.unmark();
    error.textContent = message;
    error.hidden = !message;
    if (!message) return;
    const control = condition ? this.valueControls()[condition - 1] : undefined;
    markInvalid(control);
    control?.focus();
  }

  /** Take the marks of the refusal said before off the conditions. */
  private unmark(): void {
    for (const control of Array.from(
      this.root?.querySelectorAll('[aria-invalid]') ?? []
    )) {
      control.removeAttribute('aria-invalid');
      // The error's id only: a picker's search keeps its hint.
      const kept = (control.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(id => id && id !== ERROR)
        .join(' ');
      if (kept) control.setAttribute('aria-describedby', kept);
      else control.removeAttribute('aria-describedby');
    }
  }

  /**
   * Draw the section into a form drawn already: after the fields it shows,
   * before those it folds and its buttons.
   *
   * @param form the form
   * @param members the field of the members, hidden while a rule decides them
   */
  mount(form: HTMLElement, members?: HTMLElement | null): void {
    const { translator } = this.options;
    const t = (key: string): string => translator.t(key);
    const anchor =
      form.querySelector('[data-optional]') ??
      form.querySelector('.dc-form-actions');
    const section = document.createElement('fieldset');
    section.className = 'dc-form-group dc-rule';
    section.dataset.rule = '';
    // A refusal of the rule describes the section as a whole.
    if (!this.unreadable)
      section.setAttribute('aria-describedby', 'dc-rule-error');
    render(
      section,
      html`
        <legend>${t('rule.membership')}</legend>
        <div class="dc-field dc-state-choice">
          <input type="radio" id="dc-rule-hand" name="dc-rule-mode" value="hand"${
            this.fromRule ? '' : ' checked'
          }${
            this.options.holdsRule
              ? html` aria-describedby="dc-rule-to-hand"`
              : ''
          } />
          <label for="dc-rule-hand">${t('rule.byHand')}</label>
          ${
            this.options.holdsRule
              ? html`<p class="dc-hint" id="dc-rule-to-hand">${t(
                  'rule.toHand'
                )}</p>`
              : ''
          }
        </div>
        <div class="dc-field dc-state-choice">
          <input type="radio" id="dc-rule-rule" name="dc-rule-mode" value="rule"${
            this.fromRule ? ' checked' : ''
          } />
          <label for="dc-rule-rule">${t('rule.fromRule')}</label>
        </div>
        <div class="dc-rule-body" data-rule-body hidden>${
          this.unreadable
            ? html`<p class="dc-hint" data-rule-kept>${t('rule.kept')}</p>`
            : this.bodyMarkup()
        }</div>`
    );
    if (anchor) anchor.before(section);
    else form.append(section);
    this.root = section;
    this.members = members ?? null;
    this.bind(section);
    this.show();
  }

  /** The rule's match, its conditions, their buttons and what Check said. */
  private bodyMarkup(): SafeHtml {
    const t = (key: string): string => this.options.translator.t(key);
    return html`<div class="dc-field">
            <label for="dc-rule-match">${t('rule.match')}</label>
            <select id="dc-rule-match" class="dc-input">
              <option value="all"${this.match === 'all' ? ' selected' : ''}>${t(
                'rule.all'
              )}</option>
              <option value="any"${this.match === 'any' ? ' selected' : ''}>${t(
                'rule.any'
              )}</option>
            </select>
          </div>
          <ol class="dc-rule-conditions" data-rule-conditions></ol>
          <p class="dc-error" id="dc-rule-error" data-rule-error role="alert" hidden></p>
          <div class="dc-rule-actions">
            <button type="button" class="dc-button" data-rule-add>${t(
              'rule.add'
            )}</button>
            <button type="button" class="dc-button" data-rule-check>${t(
              'rule.check'
            )}</button>
          </div>
          <div class="dc-rule-preview" data-rule-preview role="status"></div>
          <p class="dc-hint" data-rule-note>${t('rule.delegation')}</p>`;
  }

  private bind(section: HTMLElement): void {
    const match = section.querySelector<HTMLSelectElement>('#dc-rule-match');
    if (match) match.value = this.match;
    for (const radio of Array.from(
      section.querySelectorAll<HTMLInputElement>('[name="dc-rule-mode"]')
    ))
      radio.addEventListener('change', () => {
        this.fromRule = radio.value === 'rule' && radio.checked;
        this.show();
      });
    match?.addEventListener('change', event => {
      this.match =
        (event.target as HTMLSelectElement).value === 'any' ? 'any' : 'all';
      this.stale();
    });
    section.querySelector('[data-rule-add]')?.addEventListener('click', () => {
      if (this.conditions.length >= this.options.maxConditions) return;
      this.conditions.push(this.blank());
      this.drawRows(this.conditions.length - 1);
    });
    section
      .querySelector('[data-rule-check]')
      ?.addEventListener('click', () =>
        background(() => this.check(), 'rulePreview', this.options.report)
      );
  }

  /** A new condition, on the first field offered. */
  private blank(): RuleCondition {
    const field = this.options.fields[0];
    return field === 'organization'
      ? { field, value: '', subOrganizations: true }
      : { field, value: '' };
  }

  /** Show the rule or not, as the choice says, and the members field the other way. */
  private show(): void {
    const body = this.root?.querySelector<HTMLElement>('[data-rule-body]');
    if (body) body.hidden = !this.fromRule;
    if (this.members) this.members.hidden = this.fromRule;
    this.refuse('');
    if (!this.fromRule || this.unreadable) return;
    if (this.conditions.length === 0) this.conditions.push(this.blank());
    if (this.data) {
      this.drawRows();
      return;
    }
    const list = this.root?.querySelector<HTMLElement>(
      '[data-rule-conditions]'
    );
    if (list)
      render(
        list,
        html`<li class="dc-muted">${this.options.translator.t(
          'app.loading'
        )}</li>`
      );
    background(
      async () => {
        this.data = await this.load();
        if (this.fromRule) this.drawRows();
      },
      'ruleChoices',
      this.options.report
    );
  }

  /** What the conditions offer, read once: a failure is said in its row. */
  private load(): Promise<Loaded> {
    this.loaded ??= (async (): Promise<Loaded> => {
      const { fields, translator } = this.options;
      const failure = (err: unknown): string =>
        translator.t('rule.unlisted', {
          cause: err instanceof Error ? err.message : String(err),
        });
      const loaded: Loaded = { pointers: new Map() };
      await Promise.all([
        fields.includes('organization')
          ? this.options.organizations().then(
              found => (loaded.organizations = found),
              (err: unknown) => (loaded.organizationsFailed = failure(err))
            )
          : undefined,
        ...(['position', 'personalTitle'] as const)
          .filter(field => fields.includes(field))
          .map(field =>
            this.options.pointers(field).then(
              found => loaded.pointers.set(field, found),
              (err: unknown) => loaded.pointers.set(field, failure(err))
            )
          ),
      ]);
      return loaded;
    })();
    return this.loaded;
  }

  /**
   * Draw the conditions again, and focus one of them.
   *
   * @param focus the row whose field to focus, if any
   */
  private drawRows(focus?: number): void {
    const list = this.root?.querySelector<HTMLElement>(
      '[data-rule-conditions]'
    );
    if (!list) return;
    render(
      list,
      html`${this.conditions.map((condition, index) =>
        this.rowMarkup(condition, index)
      )}`
    );
    list
      .querySelectorAll<HTMLElement>('[data-rule-row]')
      .forEach((row, index) => this.bindRow(row, index));
    const add = this.root?.querySelector<HTMLButtonElement>('[data-rule-add]');
    if (add)
      add.disabled = this.conditions.length >= this.options.maxConditions;
    this.stale();
    if (focus !== undefined)
      list.querySelectorAll<HTMLElement>('[data-rule-field]')[focus]?.focus();
  }

  private rowMarkup(condition: RuleCondition, index: number): SafeHtml {
    const { translator, fields } = this.options;
    const n = index + 1;
    return html`
      <li class="dc-rule-condition" data-rule-row>
        <select class="dc-input" data-rule-field aria-label="${translator.t(
          'rule.fieldOf',
          { n }
        )}">${fields.map(
          field =>
            html`<option value="${field}"${
              field === condition.field ? ' selected' : ''
            }>${this.fieldName(field)}</option>`
        )}</select>
        <span class="dc-rule-is">${translator.t('rule.isWord')}</span>
        <div class="dc-rule-value" data-rule-holder>${this.valueMarkup(
          condition,
          index
        )}</div>
        ${
          this.conditions.length > 1
            ? html`<button type="button" class="dc-icon-button" data-rule-remove
          aria-label="${translator.t('rule.remove', { n })}">×</button>`
            : ''
        }
      </li>`;
  }

  /** A field's name in the rule: the mail domain is no attribute of its own. */
  private fieldName(field: RuleField): string {
    return field === 'mailDomain'
      ? this.options.translator.t('rule.mailDomain')
      : this.options.fieldLabel(field);
  }

  /** The control naming a condition's value, by its field. */
  private valueMarkup(condition: RuleCondition, index: number): SafeHtml {
    const { translator } = this.options;
    const label = translator.t('rule.valueOf', {
      field: this.fieldName(condition.field),
      n: index + 1,
    });
    const select = (
      choices: Choice[],
      none: string,
      named: (dn: string) => string
    ): SafeHtml => {
      // A value stored that the list lacks is offered by its name, chosen.
      const all =
        condition.value &&
        !choices.some(
          choice => choice.dn.toLowerCase() === condition.value.toLowerCase()
        )
          ? [...choices, { dn: condition.value, label: named(condition.value) }]
          : choices;
      return html`<select class="dc-input" data-rule-value aria-label="${label}">
        <option value="">${none}</option>${all.map(
          choice =>
            html`<option value="${choice.dn}"${
              choice.dn.toLowerCase() === condition.value.toLowerCase()
                ? ' selected'
                : ''
            }>${choice.label}</option>`
        )}</select>`;
    };
    const data = this.data;
    switch (condition.field) {
      case 'organization': {
        const sub = html`<label class="dc-filter-check">
          <input type="checkbox" data-rule-sub${
            condition.subOrganizations ? ' checked' : ''
          } />
          <span>${translator.t('list.subOrganizations')}</span>
        </label>`;
        const found = data?.organizations;
        if (found && 'search' in found)
          return html`<div data-rule-picker></div>${sub}`;
        return html`${select(
          found?.listed ?? [],
          translator.t('rule.chooseOrganization'),
          dn => this.options.organizationName(dn)
        )}${
          data?.organizationsFailed
            ? html`<p class="dc-hint">${data.organizationsFailed}</p>`
            : ''
        }${sub}`;
      }
      case 'position':
      case 'personalTitle': {
        const found = data?.pointers.get(condition.field);
        return html`${select(
          Array.isArray(found) ? found : [],
          translator.t('rule.choose'),
          dn => rdnValue(dn)
        )}${
          typeof found === 'string' ? html`<p class="dc-hint">${found}</p>` : ''
        }`;
      }
      case 'state':
        return select(
          this.options.states.map(state => ({
            dn: state.value,
            label: state.label,
          })),
          translator.t('rule.choose'),
          value => value
        );
      default:
        return html`<input type="text" class="dc-input" data-rule-value
          aria-label="${label}" placeholder="example.com" autocomplete="off"
          autocapitalize="none" spellcheck="false" value="${condition.value}" />`;
    }
  }

  private bindRow(row: HTMLElement, index: number): void {
    const condition = this.conditions[index];
    const field = row.querySelector<HTMLSelectElement>('[data-rule-field]');
    if (field && condition) field.value = condition.field;
    field?.addEventListener('change', event => {
      const field = (event.target as HTMLSelectElement).value as RuleField;
      this.conditions[index] =
        field === 'organization'
          ? { field, value: '', subOrganizations: true }
          : { field, value: '' };
      const holder = row.querySelector<HTMLElement>('[data-rule-holder]');
      if (holder) {
        render(holder, this.valueMarkup(this.conditions[index], index));
        this.bindValue(row, index);
      }
      this.stale();
    });
    row.querySelector('[data-rule-remove]')?.addEventListener('click', () => {
      this.conditions.splice(index, 1);
      this.drawRows(Math.min(index, this.conditions.length - 1));
    });
    if (condition) this.bindValue(row, index);
  }

  /** Keep a condition's value as its control changes. */
  private bindValue(row: HTMLElement, index: number): void {
    const value = row.querySelector<HTMLInputElement | HTMLSelectElement>(
      '[data-rule-value]'
    );
    // Said by the markup already; set again, as a select drawn into the
    // page does not always take the option its markup selects. A DN stored
    // in another case is its option's.
    const held = this.conditions[index].value;
    const options =
      value?.tagName === 'SELECT'
        ? Array.from((value as HTMLSelectElement).options, o => o.value)
        : [];
    if (value)
      value.value =
        options.find(o => o.toLowerCase() === held.toLowerCase()) ?? held;
    const update = (): void => {
      if (value) this.conditions[index].value = value.value;
      this.stale();
    };
    value?.addEventListener('change', update);
    value?.addEventListener('input', update);
    row
      .querySelector<HTMLInputElement>('[data-rule-sub]')
      ?.addEventListener('change', event => {
        this.conditions[index].subOrganizations = (
          event.target as HTMLInputElement
        ).checked;
        this.stale();
      });
    const holder = row.querySelector<HTMLElement>('[data-rule-picker]');
    const found = this.data?.organizations;
    if (!holder || !found || !('search' in found)) return;
    const { translator } = this.options;
    const current = this.conditions[index].value;
    const chosen: GroupChoice[] = current
      ? [
          {
            dn: current,
            name: this.options.organizationName(current),
            label: this.options.organizationName(current),
          },
        ]
      : [];
    new GroupPicker({
      translator,
      report: this.options.report,
      announce: this.options.announce,
      id: `dc-rule-organization-${index + 1}`,
      single: true,
      chosen,
      words: {
        field: translator.t('rule.valueOf', {
          field: this.fieldName('organization'),
          n: index + 1,
        }),
        hint: translator.t('transit.search', { count: SEARCH_MINIMUM }),
      },
      search: found.search,
      field: {
        none: translator.t('bulk.moveNone'),
        onChange: (picked: GroupChoice[]): void => {
          this.conditions[index].value = picked[0]?.dn ?? '';
          this.stale();
        },
      },
    }).render(holder);
  }

  /** The rule changed: what a preview or a refusal said of it no longer holds. */
  private stale(): void {
    this.generation++;
    // A refusal was of the rule as it was sent.
    this.refuse('');
    const preview = this.root?.querySelector<HTMLElement>(
      '[data-rule-preview]'
    );
    if (preview?.childNodes.length) render(preview, html``);
  }

  /** _Check_: how many accounts the rule selects, and the first ones. */
  private async check(): Promise<void> {
    const rule = this.rule();
    const preview = this.root?.querySelector<HTMLElement>(
      '[data-rule-preview]'
    );
    if (!rule || !preview || !this.validate()) return;
    const { translator } = this.options;
    const ticket = ++this.generation;
    render(
      preview,
      html`<p class="dc-muted">${translator.t('app.loading')}</p>`
    );
    let answer: RulePreview;
    try {
      answer = await this.options.preview(rule, PREVIEW_NAMES);
    } catch (err) {
      if (ticket !== this.generation) return;
      render(preview, html``);
      // The server's words, as they come: they say what is wrong with it.
      const { status, message } = err as { status?: number; message?: string };
      this.refuse(
        status === 400 && message
          ? message
          : translator.t('app.failed', { cause: String(message ?? err) }),
        ruleFault(err)?.condition
      );
      return;
    }
    if (ticket !== this.generation) return;
    const names = answer.entries.map(entry => entry.displayName || entry.id);
    render(
      preview,
      html`<p data-rule-count>${translator.t('rule.matches', {
        count: answer.count,
      })}</p>${
        names.length
          ? html`<ul class="dc-rule-names" data-rule-names>${names.map(
              name => html`<li>${name}</li>`
            )}${
              answer.count > names.length
                ? html`<li class="dc-muted">${translator.t('rule.more', {
                    count: answer.count - names.length,
                  })}</li>`
                : ''
            }</ul>`
          : ''
      }`
    );
  }
}
