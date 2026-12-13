/**
 * Reset passwords…, on the accounts selected in the list of users (#412):
 * a password generated for each, one request an account through the route
 * Reset password takes on the card, then every password shown once in one
 * panel, to download as a CSV file or copy.
 *
 * @module twake-directory-manager/actions/bulkPasswords
 */

import { roleAttribute } from '../api/ConsoleApiClient';
import {
  bulkCount,
  bulkPanel,
  bulkPasswordSettable,
  bulkProgressMarkup,
  bulkRefusals,
  type BulkPanel,
} from '../console/bulk';
import type { ConsoleContext } from '../console/context';
import { downloadCsv, unformula, writeCsv } from '../csv';
import { explainRefusal, helpdeskRefusal, passwordRefusal } from '../format';
import { background } from '../shared/background';
import { html, render } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';
import { dataTable } from '../ui/table';

/** An account given a new password, as the panel and the file list it. */
export interface NewPassword {
  /** Its identifier */
  id: string;
  /** Its full name, empty when it has none */
  name: string;
  /** Its mail address, empty when it has none */
  mail: string;
  /** The password the server generated */
  password: string;
}

/**
 * The file of the passwords given (`passwords.csv`): one row an account,
 * its identifier, full name, mail and password. Its headings are the
 * attributes' names (`uid`, `displayName`, `mail` and `password` on the QA
 * stack), on purpose, whatever the interface's language: the file feeds a
 * mail merge or a script, which read the same names from every
 * administrator; the panel and Copy say translated headings. The password is
 * written as it is: the apostrophe that keeps a spreadsheet from reading a
 * cell opening on `=`, `+`, `-` or `@` as a formula would make it another
 * password, and the server's generated ones hold no character a formula
 * could call anything with (no parenthesis, quote or `|`).
 *
 * @param entity the accounts' entity, whose schema names the columns
 * @param given the accounts and their passwords
 * @returns the file's content, a byte-order mark and CRLF as the console's
 *   other CSV files
 */
export function passwordsCsv(
  entity: EntityDescriptor,
  given: NewPassword[]
): string {
  return writeCsv(
    [
      [
        entity.mainAttribute,
        roleAttribute(entity.schema, 'displayName') ?? 'displayName',
        roleAttribute(entity.schema, 'primaryEmail') ?? 'mail',
        'password',
      ],
      ...given.map(row => [row.id, row.name, row.mail, row.password]),
    ],
    ',',
    [3]
  );
}

/**
 * Reset passwords… on a list's selection. A class given the context, as the
 * other actions are: it holds nothing between two calls, and the console
 * makes one.
 */
export class BulkPasswordActions {
  /** @param ctx the console, as an action sees it */
  constructor(private readonly ctx: ConsoleContext) {}

  /**
   * Give each account selected the caller may give a password to a
   * generated one, one request an account, the panel counting them as it
   * goes; then show the passwords, once. The accounts the caller may not
   * give a password to are left out and counted, as the other bulk actions
   * leave out what is not the caller's (see `Rights.setsPassword`).
   *
   * @param entity the entity listed
   * @param selected the accounts selected, by identifier
   * @returns whether any password changed, once the panel is closed
   */
  async resetMany(
    entity: EntityDescriptor,
    selected: [string, Entry][]
  ): Promise<boolean> {
    const { ctx } = this;
    const t = ctx.t;
    const { kept, leftOut } = bulkPasswordSettable(
      ctx.rights(),
      ctx.translator(),
      entity,
      selected
    );
    if (!kept.length) {
      if (leftOut) ctx.toast(leftOut, true);
      return false;
    }
    const total = kept.length;
    // Wide from the start: the passwords' table replaces the form in it.
    ctx.panel.open(
      t('bulk.passwordsTitle', { count: total }),
      body =>
        render(
          body,
          html`
          <form class="dc-form">
            ${leftOut ? html`<p class="dc-hint">${leftOut}</p>` : ''}
            <p>${t('bulk.passwordsGenerated')}</p>
            <div class="dc-field dc-state-choice">
              <input id="dc-bulk-force-change" type="checkbox" checked
                aria-describedby="dc-bulk-force-change-hint" />
              <label for="dc-bulk-force-change">${t(
                'password.forceChange'
              )}</label>
              <p id="dc-bulk-force-change-hint" class="dc-hint">${t(
                'password.forceChangeHint'
              )}</p>
            </div>
            ${bulkProgressMarkup(total)}
            <div class="dc-form-actions">
              <button type="button" class="dc-button" data-cancel>${t(
                'app.cancel'
              )}</button>
              <button type="submit" class="dc-button dc-button-primary">${t(
                'bulk.passwordsReset',
                { count: total }
              )}</button>
            </div>
          </form>`
        ),
      false,
      true
    );
    if (!ctx.panel.isOpen()) return false;
    const action = bulkPanel(ctx.panel);
    const body = ctx.panel.parts().body;
    const form = body?.querySelector('form');
    if (!body || !form) return action.settled;
    const force = form.querySelector<HTMLInputElement>('#dc-bulk-force-change');
    let running = false;
    form
      .querySelector('[data-cancel]')
      ?.addEventListener('click', () => ctx.panel.close());
    form.addEventListener('submit', event => {
      event.preventDefault();
      // A second run would generate other passwords, and the first ones
      // shown would no longer be the accounts'.
      if (running) return;
      running = true;
      for (const control of Array.from(
        form.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
          'button, input'
        )
      ))
        control.disabled = true;
      action.start();
      background(
        () => this.run(entity, kept, force?.checked ?? true, leftOut, action),
        'bulkResetPasswords',
        ctx.report
      );
    });
    return action.settled;
  }

  /**
   * Reset each account kept, counting them in the panel, then show the
   * passwords given, and those not reset, refused or not reached, with why.
   *
   * @param entity the entity listed
   * @param kept the accounts the caller may give a password to
   * @param force whether a change is required at the next sign-in
   * @param leftOut the sentence saying who was left out, said again
   * @param action the panel the action holds
   */
  private async run(
    entity: EntityDescriptor,
    kept: [string, Entry][],
    force: boolean,
    leftOut: string | undefined,
    action: BulkPanel
  ): Promise<void> {
    const { ctx } = this;
    const t = ctx.t;
    const body = ctx.panel.parts().body;
    const total = kept.length;
    const count = (done: number): void => {
      if (body && action.own())
        bulkCount(
          body,
          t('bulk.progress', { done, count: total }),
          done,
          total
        );
    };
    const given: NewPassword[] = [];
    const refused: string[] = [];
    // What the server did, not what was asked: an entity with no reset
    // attribute flags nothing.
    let mustChange = true;
    let done = 0;
    try {
      for (const [id, entry] of kept) {
        count(done);
        // Read before the request: once the server has answered, nothing
        // that throws may count a password changed as not reset.
        const name = ctx.roleValue(entity, entry, 'displayName') ?? '';
        const mail = ctx.roleValue(entity, entry, 'primaryEmail') ?? '';
        try {
          const result = await ctx.api.resetPassword(
            entity,
            id,
            undefined,
            force
          );
          if (result.password) {
            given.push({ id, name, mail, password: result.password });
            mustChange &&= result.forceChange ?? force;
          } else refused.push(`${id}: ${t('app.error')}`);
        } catch (err) {
          refused.push(`${id}: ${this.refusal(entity, entry, id, err)}`);
        }
        done++;
      }
      count(done);
    } catch {
      // The console failed, rather than a reset: the accounts not reached
      // are said not reset, rather than leave the progress held on screen.
      for (const [id] of kept.slice(done))
        refused.push(`${id}: ${t('app.error')}`);
    } finally {
      action.finish(given.length > 0);
    }
    if (given.length)
      ctx.toast(t('bulk.passwordsDone', { count: given.length }));
    const words = {
      leftOut,
      refused,
      mustChange: mustChange && given.length > 0,
    };
    if (action.own() && body) {
      if (given.length) this.show(body, entity, given, words);
      else
        bulkRefusals(
          body,
          {
            leftOut,
            heading: t('bulk.notReset', { count: refused.length }),
            close: t('app.close'),
          },
          refused,
          () => ctx.panel.close(true)
        );
      return;
    }
    // The panel was taken meanwhile, by another opened over it: the
    // passwords, the only copy there is, get a panel of their own once that
    // one is closed, as a single reset's does.
    if (given.length)
      ctx.panel.whenFree(() =>
        ctx.panel.open(
          t('bulk.passwordsShown'),
          inner => this.show(inner, entity, given, words),
          false,
          true
        )
      );
  }

  /**
   * Why the server refused an account a password: a helpdesk refused an
   * account holding a role (#424), a password the directory's policy
   * refused, else the console's usual words.
   */
  private refusal(
    entity: EntityDescriptor,
    entry: Entry,
    id: string,
    err: unknown
  ): string {
    const { ctx } = this;
    return (
      helpdeskRefusal(
        err,
        ctx.rights().helps(entity, entry),
        ctx.translator()
      ) ??
      passwordRefusal(err, ctx.api.settings.passwordRules, ctx.translator()) ??
      explainRefusal(err, entity.schema, ctx.translator(), id).message
    );
  }

  /**
   * The passwords given, in place of the form that asked for them: the one
   * thing the console cannot fetch again. They stay until the panel is
   * closed on purpose; closing it before they were downloaded or copied asks
   * first, in the panel, as a single reset's does, and a reload asks the
   * browser's question.
   *
   * @param body the panel's body
   * @param entity the accounts' entity
   * @param given the accounts and their passwords
   * @param words who was left out, the accounts not reset, and whether a
   *   change is required at the next sign-in
   */
  private show(
    body: HTMLElement,
    entity: EntityDescriptor,
    given: NewPassword[],
    words: { leftOut?: string; refused: string[]; mustChange: boolean }
  ): void {
    const { ctx } = this;
    const t = ctx.t;
    const heading = ctx.panel.parts().heading;
    if (heading) heading.textContent = t('bulk.passwordsShown');
    const columns = [
      t('members.identifier'),
      t('members.fullName'),
      t('members.email'),
      t('bulk.passwordColumn'),
    ];
    const help = [
      t('bulk.passwordsKeep'),
      ...(words.mustChange ? [t('bulk.passwordsMustChange')] : []),
    ].join(' ');
    render(
      body,
      html`
      <div class="dc-form">
        ${words.leftOut ? html`<p class="dc-hint">${words.leftOut}</p>` : ''}
        <p class="dc-hint" data-passwords-help>${help}</p>
        ${dataTable({
          wrapperClassName: 'dc-bulk-passwords',
          name: { labelledBy: 'dc-panel-title' },
          columns: columns.map(title => ({ heading: title })),
          rows: given.map(
            row => html`<tr>
              <td>${row.id}</td>
              <td>${row.name}</td>
              <td>${row.mail}</td>
              <td class="dc-bulk-password">${row.password}</td>
            </tr>`
          ),
        })}
        ${
          words.refused.length
            ? html`<p>${t('bulk.notReset', { count: words.refused.length })}</p>
              <ul class="dc-confirm-items">${words.refused.map(
                line => html`<li>${line}</li>`
              )}</ul>`
            : ''
        }
        <div class="dc-generated-leave" data-leave hidden>
          <p>${t('bulk.passwordsLeave')}</p>
          <button type="button" class="dc-button" data-leave-back>${t(
            'app.back'
          )}</button>
          <button type="button" class="dc-button dc-button-primary" data-leave-close>${t(
            'app.close'
          )}</button>
        </div>
        <div class="dc-form-actions" data-done-actions>
          <button type="button" class="dc-button" data-download-passwords>${t(
            'bulk.passwordsDownload'
          )}</button>
          <button type="button" class="dc-button" data-copy-passwords>${t(
            'detail.copy'
          )}</button>
          <button type="button" class="dc-button dc-button-primary" data-done>${t(
            'password.done'
          )}</button>
        </div>
      </div>`
    );

    const leave = body.querySelector<HTMLElement>('[data-leave]');
    const actions = body.querySelector<HTMLElement>('[data-done-actions]');
    const download = body.querySelector<HTMLElement>(
      '[data-download-passwords]'
    );
    // Downloaded or copied: they are kept somewhere, and Done closes.
    let kept = false;
    // Asked once per attempt to close: a second Escape, or Close, goes.
    const ask = (shown: boolean): void => {
      if (leave) leave.hidden = !shown;
      if (actions) actions.hidden = shown;
    };
    const keep = (): void => {
      kept = true;
      ask(false);
    };
    ctx.panel.setGuard((): boolean => {
      if (kept || (leave && !leave.hidden)) return true;
      ask(true);
      body.querySelector<HTMLElement>('[data-leave-close]')?.focus();
      return false;
    });
    ctx.panel.setDirty((): boolean => !kept);

    // Counted as kept once clicked: the page cannot tell whether the browser
    // saved the file or its save dialog was cancelled, and asking each time
    // after a download would teach to answer Close without reading.
    download?.addEventListener('click', () => {
      downloadCsv('passwords.csv', passwordsCsv(entity, given));
      keep();
    });
    const copy = body.querySelector<HTMLElement>('[data-copy-passwords]');
    copy?.addEventListener('click', () => {
      const said = (key: string): void => {
        copy.textContent = t(key);
        setTimeout(() => {
          copy.textContent = t('detail.copy');
        }, 2000);
      };
      // Absent outside a secure context, or refused: the table is selected
      // for the reader to copy by hand, as a single password's field is.
      const failed = (): void => {
        const table = body.querySelector('table');
        if (table) window.getSelection()?.selectAllChildren(table);
        said('bulk.passwordsCopyFailed');
      };
      if (!navigator.clipboard) return failed();
      // One line an account, the cells parted by tabs: pasted into a
      // spreadsheet, each lands in its column. A tab or a line break in a
      // name would shift the cells, and a name opening on `=` would be
      // evaluated, as in a file (see `unformula`); the password is pasted as
      // generated, as `passwordsCsv` writes it.
      const cell = (value: string): string =>
        unformula(value.replace(/[\t\r\n]+/g, ' '));
      const text = [
        columns,
        ...given.map(row => [
          cell(row.id),
          cell(row.name),
          cell(row.mail),
          row.password,
        ]),
      ]
        .map(cells => cells.join('\t'))
        .join('\n');
      navigator.clipboard.writeText(text).then(() => {
        keep();
        said('detail.copied');
      }, failed);
    });
    body
      .querySelector('[data-done]')
      ?.addEventListener('click', () => ctx.panel.close());
    body.querySelector('[data-leave-back]')?.addEventListener('click', () => {
      ask(false);
      download?.focus();
    });
    body
      .querySelector('[data-leave-close]')
      ?.addEventListener('click', () => ctx.panel.close(true));
    download?.focus();
  }
}
