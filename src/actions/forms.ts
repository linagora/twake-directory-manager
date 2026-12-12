/**
 * The forms: an entry of a flat or group entity created or edited, and an
 * organization created or edited through its own endpoints, a refusal said
 * under the field at fault (#220).
 *
 * @module twake-directory-manager/actions/forms
 */

import { isDomainBranch, roleAttribute } from '../api/ConsoleApiClient';
import { EntityForm } from '../components/EntityForm';
import type { FormDraft } from '../components/formDraft';
import { PolicyField } from '../components/policyField';
import type { ConsoleContext } from '../console/context';
import {
  comparableDn,
  createdEntryId,
  entryValue,
  explainRefusal,
  passwordRefusal,
  parentDn as parentOf,
  pointerLabel,
  readFailure,
  resolveText,
  rdnValue,
} from '../format';
import { stateName, withoutState } from '../components/stateField';
import { forgetDraft, takeDraft, type Draft } from '../session';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Entry, PasswordPolicy } from '../types';

/** What a form a draft was taken from is opened with again. */
interface Kept {
  draft: FormDraft;
  notice: string;
}

/** What a form is opened for: where it goes, and what follows its creation. */
interface Here {
  preset?: Entry;
  created?(): void;
}

/** The first value of an attribute, when there is one. */
function firstValue(value: string | string[] | undefined): string | undefined {
  return (Array.isArray(value) ? value[0] : value) || undefined;
}

/**
 * The deployment's text, ended as a sentence: the form says another one
 * after it, which would otherwise run on from it.
 */
const sentence = (text: string | undefined): string | undefined =>
  text && !/[.!?…。]$/u.test(text) ? `${text}.` : text;

/**
 * The create and edit forms, in the side panel. A class given the context,
 * as the other actions are: it holds nothing between two forms — what one
 * waits for is the panel's (`ctx.panel`) and the form's own — and the
 * console makes one.
 */
export class FormActions {
  /** @param ctx the console, as an action sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Create or edit an entry of a flat or group entity.
   *
   * @param entity the entity
   * @param entry the entry to edit; none to create one
   * @param here where a creation was asked for: what the new entry starts
   *   with, and what to do once it exists instead of opening its card
   */
  open(
    entity: EntityDescriptor,
    entry?: Entry,
    here?: Here,
    kept?: Kept
  ): void {
    const { ctx } = this;
    // Organizations are written through their own endpoints, whatever offered
    // the form. The dashboard's "New organization" button came through here,
    // and this path reads the new entry's id from the create response, which
    // the organizations endpoint does not return: the organization was
    // created and the console then navigated to no entry at all.
    if (entity.kind === 'organization')
      return this.openOrganization(entity, entry);
    const t = ctx.t;
    // Read once for the form, however many addresses it completes.
    const domains = ctx.api.mailDomains(ctx.entities());
    const policy = entry ? this.policyField(entity, entry) : undefined;
    const form = new EntityForm({
      entities: ctx.entities(),
      report: ctx.report,
      announce: ctx.announce,
      entity,
      entry,
      preset: here?.preset,
      draft: kept?.draft,
      notice: kept?.notice,
      translator: ctx.translator(),
      // Only where the server acts on the dates (#427), as the card does.
      scheduled: ctx.api.lifecycle.served
        ? ctx.api.lifecycle.dates(entity)
        : undefined,
      typeAhead: (branch: string): boolean =>
        isDomainBranch(ctx.entities(), branch),
      mailDomains: domains
        ? (organization?: string): Promise<string[]> =>
            domains.names(organization)
        : undefined,
      pointerOptions: (
        branch: string
      ): Promise<{ dn: string; label: string }[]> =>
        ctx.api.pointerOptions(
          branch,
          ctx.entities(),
          ctx.translator().language
        ),
      pointerSearch: (
        branch: string,
        failed?: boolean
      ):
        | ((
            query: string
          ) => Promise<{ dn: string; label: string; token?: string }[]>)
        | undefined => ctx.api.pointerSearch(branch, ctx.entities(), failed),
      memberSearch: (
        role: 'members' | 'owners'
      ):
        | ((query: string) => Promise<{ dn: string; label: string }[]>)
        | undefined => ctx.api.memberSearch(role, ctx.entities()),
      externalMembers: ctx.api.externalMembers,
      teamMailboxesKeepDomain: ctx.api.teamMailboxesKeepDomain,
      fullNameFormat: ctx.api.settings.fullNameFormat,
      passwordRules: sentence(
        resolveText(ctx.api.settings.passwordRules, ctx.translator().language)
      ),
      onCancel: (): void => {
        forgetDraft();
        ctx.panel.close();
      },
      onSubmit: async (
        values: Record<string, string | string[]>,
        cleared: string[]
      ): Promise<void> => {
        const id = entry
          ? String(entryValue(entry, entity.mainAttribute) ?? '')
          : createdEntryId(entity, undefined, values);
        // A save may move the entry into the branch or out of it: the
        // banner's count then follows rather than waiting for the next
        // Overview.
        const wasInTransit = !!entry && ctx.inTransit(entity, entry);
        const after: Entry = { ...entry, ...values };
        const counted = (): void => {
          if (wasInTransit || ctx.inTransit(entity, after))
            ctx.refreshTransit();
        };
        try {
          if (entry) {
            // The entry as stored: what a membership change is diffed against.
            await ctx.api.update(entity, id, values, cleared, entry);
            const unapplied = await this.applyPolicy(entry, policy);
            forgetDraft();
            counted();
            if (unapplied)
              ctx.toast(
                t('policyField.saveFailed', { reason: unapplied }),
                true
              );
            else ctx.toast(t('save.done'));
            ctx.panel.close(true);
            await ctx.refresh();
          } else {
            const { values: sent, state } = withoutState(entity, values);
            const created = await ctx.api.create(entity, sent);
            forgetDraft();
            counted();
            const createdId = createdEntryId(entity, created, values);
            const unapplied = state
              ? await this.setState(entity, createdId, values, state)
              : undefined;
            if (unapplied) ctx.toast(unapplied, true);
            else ctx.toast(this.createdToast(entity, values, createdId));
            // Created from an organization's card, the entry joins its table
            // there: the next one is often created right after it.
            const next = (): void => {
              if (here?.created) here.created();
              else
                ctx.go(
                  createdId
                    ? `${entity.key}/${encodeURIComponent(createdId)}`
                    : entity.key
                );
            };
            if (
              await ctx.givePassword(entity, values, createdId, next, () =>
                form.isShown()
              )
            )
              return;
            // Gone elsewhere while the server answered, the creation or a
            // failed reset: neither the panel now open nor the card are its
            // own to take.
            if (!form.isShown()) return;
            ctx.panel.close(true);
            next();
          }
        } catch (err) {
          // Refused the rights to the organization it goes to, that is the
          // one named; refused them to the entry itself, the entry.
          const organization = this.organizationRefused(
            entity,
            values,
            entry,
            form
          );
          await this.refuseSave(
            err,
            entity,
            form,
            organization?.name ??
              (entry
                ? ctx.personName(entity, entry, id)
                : ctx.submittedName(entity, values, id)),
            organization?.attribute
          );
        }
      },
    });

    // A 401 keeps what the form holds, and the console offers it back once
    // signed in again (see `Draft`).
    const link = entity.organizationLink;
    const parent = link
      ? firstValue(entryValue(here?.preset, link))
      : undefined;
    ctx.watchDraft(() => this.held(entity, form, entry, parent));

    ctx.panel.open(
      entry
        ? `${t('app.edit')} — ${ctx.entryName(entity, String(entryValue(entry, entity.mainAttribute) ?? ''))}`
        : ctx.createLabel(entity),
      (body: HTMLElement): void => {
        background(() => form.render(body), 'form.render', ctx.report);
        ctx.panel.guardDiscard(body, () => form.isDirty());
        // Drawn by now: the form is put in the body before its first wait.
        if (policy)
          background(() => policy.mount(body), 'policyField', ctx.report);
      },
      !form.wantsPanel
    );
  }

  /**
   * Write the policy the form's field chose, after the account's attributes
   * are saved: a refusal of it is no refusal of the save, which stands, and
   * is said apart rather than keep the form open as if nothing were saved.
   *
   * @param entry the account, as stored
   * @param policy the form's field, none when it offers none
   * @returns why the policy was not applied; none when it was, or unchanged
   */
  private async applyPolicy(
    entry: Entry,
    policy: PolicyField | undefined
  ): Promise<string | undefined> {
    const chosen = policy?.chosen();
    if (chosen === undefined) return undefined;
    try {
      await this.ctx.api.passwordPolicy.assign(String(entry.dn), chosen);
      return undefined;
    } catch (err) {
      return readFailure(err, this.ctx.translator()).message;
    }
  }

  /**
   * The _Password policy_ field of an account's form (#426), for whoever
   * manages the policies and may change the account, where the server
   * applies a policy and tells which one the account names. A new account takes the
   * default policy: its own is chosen once it exists.
   *
   * @param entity the account's entity
   * @param entry the account, as stored
   */
  private policyField(
    entity: EntityDescriptor,
    entry: Entry
  ): PolicyField | undefined {
    const { ctx } = this;
    const routes = ctx.api.passwordPolicy;
    const locks = routes.locks;
    const rights = ctx.rights();
    const dn = entry.dn ? String(entry.dn) : '';
    if (
      !dn ||
      !entity.password ||
      !routes.assigns ||
      !locks ||
      !rights.managesPolicies() ||
      !rights.writes(entity, entry)
    )
      return undefined;
    // Read once, by whichever of the field's two reads asks first.
    let read: Promise<PasswordPolicy[]> | undefined;
    const policies = (): Promise<PasswordPolicy[]> =>
      (read ??= ctx.api.passwordPolicies().then(answer => answer.policies));
    return new PolicyField(ctx.translator(), policies, async () => {
      // The policy the account names, none for the default one
      // (linagora/ldap-rest#913): one naming the default policy shows it.
      const { assignedPolicy } = await locks.read(dn);
      if (!assignedPolicy) return '';
      // Its name in the list, else from its DN: one the list lacks.
      const listed = await policies().catch(() => []);
      return (
        listed.find(
          item => comparableDn(item.dn) === comparableDn(assignedPolicy)
        )?.cn ?? rdnValue(assignedPolicy)
      );
    });
  }

  /**
   * What a form holds, to keep across a sign-in again: its page, its entity,
   * whether it edits an entry or creates one, the entry when it edits and the
   * organization a creation goes under, and the fields changed. Null once the
   * form is closed, for nothing to be kept.
   *
   * @param entity the entity the form writes
   * @param form the form open
   * @param entry the entry edited; none for a creation
   * @param parent the organization a creation goes under, when it says
   * @returns the draft, or null
   */
  private held(
    entity: EntityDescriptor,
    form: EntityForm,
    entry?: Entry,
    parent?: string
  ): Draft | null {
    if (!form.isShown()) return null;
    const dn = entry?.dn ? String(entry.dn) : parent;
    return {
      at: Date.now(),
      user: this.ctx.rights().user,
      page: window.location.hash.replace(/^#\//, ''),
      entity: entity.key,
      ...(entry ? { edit: true } : {}),
      ...(dn ? { dn } : {}),
      ...form.draft(),
    };
  }

  /**
   * Offer back the draft a form held when the session ended: its page, then
   * its form, prefilled and said to be restored. Taken once, and only for the
   * account that kept it.
   */
  async offerDraft(): Promise<void> {
    const { ctx } = this;
    const draft = takeDraft(ctx.rights().user);
    if (!draft) return;
    const entity = ctx.entities().find(item => item.key === draft.entity);
    if (!entity) return;
    // The page the address names, after `#/`, as a draft records it. Its
    // hash change is waited for, so that the navigation close it drives has
    // run before the form opens (#330).
    if (draft.page && draft.page !== window.location.hash.replace(/^#\//, ''))
      await ctx.restorePage(draft.page);
    await this.restore(entity, draft);
  }

  /**
   * Open again the form a draft was taken from, on the page it was opened on,
   * with what it held and a notice to check it before saving: the entry read
   * again when the form edited one, the organization a creation goes under
   * kept.
   *
   * @param entity the entity the form writes
   * @param draft what the form held, once its page is back
   */
  async restore(entity: EntityDescriptor, draft: Draft): Promise<void> {
    const { ctx } = this;
    const kept: Kept = {
      draft: { values: draft.values, cleared: draft.cleared },
      notice: ctx.t('form.draftRestored'),
    };
    try {
      if (!draft.edit) {
        const link = entity.organizationLink;
        const preset: Entry = link && draft.dn ? { [link]: draft.dn } : {};
        if (entity.kind === 'organization')
          this.openOrganization(entity, undefined, draft.dn, kept);
        else this.open(entity, undefined, { preset }, kept);
        return;
      }
      if (entity.kind === 'organization')
        this.openOrganization(
          entity,
          await ctx.api.organization(String(draft.dn)),
          undefined,
          kept
        );
      else
        this.open(
          entity,
          await ctx.api.get(entity, String(draft.dn)),
          undefined,
          kept
        );
    } catch (err) {
      ctx.toast(
        ctx.t('form.draftLost', {
          reason: readFailure(err, ctx.translator()).message,
        }),
        true
      );
    }
  }

  /**
   * Organizations live in the tree, so their form writes through the
   * organization endpoints rather than the flat ones.
   *
   * A new one given no parent goes where the caller may create it: at the
   * root when the scope allows it there, otherwise under their one written
   * branch, or under the one they pick when they write several.
   *
   * @param entity the organizations' entity
   * @param entry the organization to edit; none to create one
   * @param parentDn where a new one goes, when the page that offered it says
   */
  openOrganization(
    entity: EntityDescriptor,
    entry?: Entry,
    parentDn?: string,
    kept?: Kept
  ): void {
    const { ctx } = this;
    const t = ctx.t;
    const rights = ctx.rights();
    const parents = entry || parentDn ? [] : rights.creationParents(entity);
    if (parents.length === 1) parentDn = parents[0].dn;
    let picker: HTMLSelectElement | null = null;
    const parent = (): string | undefined =>
      parents.length > 1
        ? (parents.find(item => item.dn === picker?.value) ?? parents[0]).dn
        : parentDn;
    // Read once for the form, whichever parent is picked meanwhile.
    const domains = rights.inheritsDomains(entity)
      ? ctx.api.mailDomains(ctx.entities())
      : undefined;
    // The organization the new one goes under, or the one an edited one
    // hangs from: the server walks up from there.
    const linkable = domains
      ? (): Promise<string[]> =>
          domains.linked(
            (entry?.dn ? parentOf(entry.dn) : parent()) ?? entity.base
          )
      : undefined;
    const form = new EntityForm({
      report: ctx.report,
      announce: ctx.announce,
      entity,
      entry,
      translator: ctx.translator(),
      // Only where the server acts on the dates (#427), as the card does.
      scheduled: ctx.api.lifecycle.served
        ? ctx.api.lifecycle.dates(entity)
        : undefined,
      draft: kept?.draft,
      notice: kept?.notice,
      typeAhead: (branch: string): boolean =>
        isDomainBranch(ctx.entities(), branch),
      linkableDomains: linkable,
      pointerOptions: (
        branch: string
      ): Promise<{ dn: string; label: string }[]> =>
        ctx.api.pointerOptions(
          branch,
          ctx.entities(),
          ctx.translator().language
        ),
      pointerSearch: (
        branch: string,
        failed?: boolean
      ):
        | ((
            query: string
          ) => Promise<{ dn: string; label: string; token?: string }[]>)
        | undefined => ctx.api.pointerSearch(branch, ctx.entities(), failed),
      onCancel: (): void => {
        forgetDraft();
        ctx.panel.close();
      },
      onSubmit: (
        values: Record<string, string | string[]>,
        cleared: string[]
      ): Promise<void> =>
        this.submitOrganization(
          entity,
          values,
          cleared,
          entry,
          parent(),
          form,
          linkable
        ),
    });

    // A 401 keeps what the form holds, the parent picked included.
    ctx.watchDraft(() => this.held(entity, form, entry, parent()));

    const title = entry
      ? `${t('app.edit')} — ${ctx.entryName(entity, String(entryValue(entry, entity.mainAttribute) ?? ''))}`
      : parentDn
        ? t('tree.addUnder', {
            name: this.organizationName(entity, parentDn),
          })
        : ctx.createLabel(entity);
    ctx.panel.open(
      title,
      (body: HTMLElement): void => {
        // The parent picked is outside the form, and as much typed in it.
        let moved = false;
        ctx.panel.guardDiscard(body, () => moved || form.isDirty());
        if (parents.length < 2) {
          background(() => form.render(body), 'form.render', ctx.report);
          return;
        }
        render(
          body,
          html`
          <div class="dc-field">
            <label for="dc-organization-parent">${t('tree.parent')}</label>
            <select id="dc-organization-parent" class="dc-input">
              ${parents.map(
                item => html`<option value="${item.dn}">${item.label}</option>`
              )}
            </select>
          </div>
          <div data-organization-form></div>`
        );
        picker = body.querySelector<HTMLSelectElement>(
          '#dc-organization-parent'
        );
        picker?.addEventListener('change', () => {
          moved = true;
        });
        background(
          () =>
            form.render(
              body.querySelector<HTMLElement>(
                '[data-organization-form]'
              ) as HTMLElement
            ),
          'form.render',
          ctx.report
        );
      },
      !form.wantsPanel
    );
  }

  /**
   * Write what the organization form submitted, then draw the view again
   * with the organization on screen.
   *
   * Only the branch the change happened in is read again: the rest of the
   * tree, and the branches the administrator had opened, stay as they were.
   *
   * @param entity the organization entity
   * @param values what the form submitted
   * @param cleared attributes the form emptied
   * @param entry the organization edited; none for a new one
   * @param parentDn where a new one goes; the server's default when omitted
   * @param form the form submitted, to show a refusal under its field
   * @param linkable the domains the form read as linked above, to tell a
   *   refused link from refused rights
   */
  private async submitOrganization(
    entity: EntityDescriptor,
    values: Record<string, string | string[]>,
    cleared: string[],
    entry?: Entry,
    parentDn?: string,
    form?: EntityForm,
    linkable?: () => Promise<string[]>
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    try {
      if (entry?.dn) {
        const dn = String(entry.dn);
        await ctx.api.updateOrganization(dn, values, cleared);
        forgetDraft();
        ctx.toast(t('save.done'));
        ctx.panel.close(true);
        // Its parent's children are read again, for a changed name. The
        // address already names it, so the view drawn again shows its card,
        // the tree open down to it.
        const tree = ctx.tree();
        const parent = tree?.parentOf(dn);
        // The top hangs from nothing: it is read again itself, for its name
        // and path, which the filter finds.
        if (tree) await tree.refresh(parent ?? undefined).catch(() => []);
      } else {
        await ctx.api.createOrganization(values, parentDn);
        forgetDraft();
        ctx.toast(
          this.createdToast(
            entity,
            values,
            createdEntryId(entity, undefined, values)
          )
        );
        ctx.panel.close(true);
        // The new organization is found among its parent's children by the
        // name it was given, since the server answers no DN. From the tree,
        // it is then shown and selected where it was created; from the
        // overview, the overview stays.
        const children =
          (await ctx
            .tree()
            ?.refresh(parentDn)
            .catch(() => [])) ?? [];
        const raw = values[entity.mainAttribute];
        const name = String(
          (Array.isArray(raw) ? raw[0] : raw) ?? ''
        ).toLowerCase();
        const created = children.find(
          child =>
            rdnValue(child.dn).toLowerCase() === name ||
            child.name.toLowerCase() === name
        );
        if (created && ctx.route().view !== 'dashboard')
          ctx.record(`organizations/${encodeURIComponent(created.dn)}`);
      }
      await ctx.refresh();
    } catch (err) {
      // Named as the panel's title names it. A new one is judged on the
      // organization it goes under, which is the one named then.
      const id = entry
        ? String(entryValue(entry, entity.mainAttribute) ?? '')
        : createdEntryId(entity, undefined, values);
      const parent = parentDn ?? ctx.api.organizationRoot;
      const domainLink = await this.domainLinkRefused(
        entity,
        err,
        values,
        entry,
        parent,
        linkable
      );
      if (domainLink) {
        const message = t('form.notLinkedAbove');
        if (form?.refuse(domainLink, message))
          ctx.toast(t('refusal.seeField'), true);
        else ctx.toast(message, true);
        return;
      }
      await this.refuseSave(
        err,
        entity,
        form,
        entry
          ? ctx.entryName(entity, id)
          : parent
            ? this.organizationName(entity, parent)
            : ctx.submittedName(entity, values, id)
      );
    }
  }

  /**
   * The domain-link attribute, when a refusal of an organization's change
   * is about the domains it links rather than about the branch.
   *
   * ldap-rest words every refusal of rights alike (`forbidden`), so the
   * console said "You do not administer France" of an organization the
   * caller does administer, refused only a domain no organization above it
   * links (#375). Creating or changing an organization asks for write on
   * its parent alone, a domain newly linked being held to more, and only
   * for a caller the server does not let link any domain. When the caller
   * has that right as the server judges it — an organization edited by its
   * parent on the most specific branch, a narrower rule refusing it
   * included, a new one by the organization it goes under — and the change
   * adds a domain the form did not read as linked above, the domain is what
   * was refused. One it did read there is one the server accepts, so such a
   * refusal is about something else, a narrower rule or a view gone stale;
   * when the form could not read what is linked above, and offered every
   * domain, the domain is blamed.
   *
   * @param entity the organizations
   * @param err what the request threw
   * @param values what the form sent
   * @param entry the organization edited; none for a new one
   * @param parentDn where a new one goes
   * @param linkable the domains the form read as linked above
   * @returns the attribute, or undefined when the refusal is about rights
   *   on the branch or about nothing the console can tell
   */
  private async domainLinkRefused(
    entity: EntityDescriptor,
    err: unknown,
    values: Record<string, string | string[]>,
    entry?: Entry,
    parentDn?: string,
    linkable?: () => Promise<string[]>
  ): Promise<string | undefined> {
    const { refusal } = (err ?? {}) as { refusal?: { code?: string } };
    if (refusal?.code !== 'forbidden') return undefined;
    const attribute = roleAttribute(entity.schema, 'domainLink');
    const rights = this.ctx.rights();
    if (!attribute || !rights.inheritsDomains(entity)) return undefined;
    const writes = entry?.dn
      ? rights.organizationRights(String(entry.dn)).write
      : !!parentDn && rights.createsUnder(parentDn);
    if (!writes) return undefined;
    const held = new Set(
      [entryValue(entry, attribute) ?? []].flat().map(comparableDn)
    );
    const added = [values[attribute] ?? []]
      .flat()
      .filter(dn => dn.trim() && !held.has(comparableDn(dn)));
    if (added.length === 0) return undefined;
    const above = await linkable?.().catch(() => undefined);
    if (!above) return attribute;
    const known = new Set(above.map(comparableDn));
    return added.some(dn => !known.has(comparableDn(dn)))
      ? attribute
      : undefined;
  }

  /**
   * The organization a refusal of the caller's rights is about, when the
   * write puts an entry in one.
   *
   * ldap-rest judges a new entry on the organization it is attached to, not
   * on the entry: "You do not administer Alice Martin" said of an account
   * that does not exist yet. A change of organization is judged on both
   * ends — reading where the entry is, writing where it goes — and the scope
   * says which the caller lacks; where it says nothing, the destination is
   * the one asked more of. Any other change is judged on the entry, and
   * none is returned.
   *
   * @param entity the entity of the entry written
   * @param values what the form sent
   * @param entry the entry as stored; none for a new one
   * @param form the form, which names the organizations it offered
   * @returns the organization by its path, and the field naming it
   */
  private organizationRefused(
    entity: EntityDescriptor,
    values: Record<string, string | string[]>,
    entry?: Entry,
    form?: EntityForm
  ): { name: string; attribute: string } | undefined {
    const { ctx } = this;
    const link = entity.organizationLink;
    const sent = link ? [values[link] ?? []].flat()[0]?.trim() : undefined;
    if (!link || !sent) return undefined;
    const named = (dn: string): string =>
      form?.pointerName(dn) ??
      pointerLabel(ctx.entities(), dn, ctx.translator().language) ??
      rdnValue(dn);
    const stored = entry
      ? String([entryValue(entry, link) ?? []].flat()[0] ?? '').trim()
      : '';
    const rights = ctx.rights();
    if (!stored || !rights.restricted)
      return { name: named(sent), attribute: link };
    const writes = rights.writesWithin(sent);
    return {
      name: writes
        ? (ctx.roleValue(entity, entry as Entry, 'organizationPath') ??
          named(stored))
        : named(sent),
      attribute: link,
    };
  }

  /**
   * Say why a save was refused: under the field at fault when the form shows
   * it, the toast then only pointing there — it disappears while the form
   * stays open — and in the toast otherwise. Said in the interface's
   * language, naming the fields the way the form does (see
   * {@link explainRefusal}).
   *
   * @param err what the request threw
   * @param entity the entity of the entry refused
   * @param form the form that was saved
   * @param name what a refusal of rights is about: the entry, or the
   *   organization it goes to
   * @param field the attribute naming that organization
   */
  private async refuseSave(
    err: unknown,
    entity: EntityDescriptor,
    form: EntityForm | undefined,
    name: string,
    field?: string
  ): Promise<void> {
    const { ctx } = this;
    const password = passwordRefusal(
      err,
      ctx.api.settings.passwordRules,
      ctx.translator()
    );
    const explained = password
      ? { message: password, attribute: entity.password }
      : explainRefusal(
          err,
          entity.schema,
          ctx.translator(),
          name || undefined,
          field
        );
    const kept = await this.keptInTrash(err);
    const { attribute } = explained;
    const message = kept
      ? ctx.t('refusal.uniqueTrashed', { value: kept })
      : explained.message;
    // The form may have been closed while the trash was read.
    if (attribute && form?.isShown() && form.refuse(attribute, message))
      ctx.toast(ctx.t('refusal.seeField'), true);
    else ctx.toast(message, true);
  }

  /**
   * The address a refusal says is taken, when a deleted account the caller
   * may restore holds it in the trash: the directory keeps it reserved there
   * until the account is deleted for good, and its refusal does not say so.
   *
   * @param err what the save threw
   * @returns the address, none when the trash does not hold it or cannot be
   *   read
   */
  private async keptInTrash(err: unknown): Promise<string | undefined> {
    const { trash } = this.ctx.api;
    const refusal = (err as { refusal?: { code?: string; value?: string } })
      .refusal;
    if (!trash.served || refusal?.code !== 'unique' || !refusal.value) return;
    const wanted = refusal.value.toLowerCase();
    try {
      const { entries } = await trash.list();
      return entries.some(entry => entry.mail?.toLowerCase() === wanted)
        ? refusal.value
        : undefined;
    } catch {
      // Unread, the trash leaves the server's refusal as it was said.
      return undefined;
    }
  }

  /**
   * An organization by the name the console gives it elsewhere: its path,
   * as the parent picker and the banner say it, else its name in the tree.
   *
   * @param entity the organizations
   * @param dn the organization
   */
  private organizationName(entity: EntityDescriptor, dn: string): string {
    return (
      this.ctx
        .rights()
        .creationParents(entity)
        .find(item => comparableDn(item.dn) === comparableDn(dn))?.label ??
      this.ctx.tree()?.nameOf(dn) ??
      rdnValue(dn)
    );
  }

  /**
   * What says an entry was created: named by its full name, else as its
   * card names it. "Created" alone did not say what.
   *
   * @param entity the entity the entry belongs to
   * @param values what the form sent
   * @param id the entry's main attribute value; empty when unknown
   */
  /**
   * Put an account just created in the state chosen, which the server does
   * not take at creation. When that fails the account exists: the message
   * says so, and what is not applied, and the card opened next offers
   * Change state….
   *
   * @returns what to tell, when the state could not be set
   */
  private async setState(
    entity: EntityDescriptor,
    id: string,
    values: Record<string, string | string[]>,
    state: string
  ): Promise<string | undefined> {
    const { ctx } = this;
    try {
      // The server named no account: there is none to put in a state.
      if (!id) throw new Error('no identifier');
      await ctx.api.setStatus(entity, id, state);
      return undefined;
    } catch (err) {
      const name = ctx.submittedName(entity, values, id) || id;
      return ctx.t('create.stateFailed', {
        name,
        state: stateName(entity, state, {
          translator: ctx.translator(),
          entities: ctx.entities(),
        }),
        reason: explainRefusal(err, entity.schema, ctx.translator(), name)
          .message,
      });
    }
  }

  private createdToast(
    entity: EntityDescriptor,
    values: Record<string, string | string[]>,
    id: string
  ): string {
    const name = this.ctx.submittedName(entity, values, id);
    return name
      ? this.ctx.t('create.doneNamed', { name })
      : this.ctx.t('create.done');
  }
}
