/**
 * What the list's bulk actions share, Add to a group… in
 * `actions/groups.ts`, Change state… in `actions/state.ts`, Move to… in
 * `actions/move.ts` and Reset passwords… in `actions/bulkPasswords.ts`: the
 * entries of the selection the caller may act on,
 * the panel an action holds while its work runs (#220), and the progress
 * and refusals it shows there.
 *
 * @module twake-directory-manager/console/bulk
 */

import type { Translator } from '../i18n';
import type { Rights } from '../rights';
import { html, render, type SafeHtml } from '../shared/html';
import type { EntityDescriptor, Entry } from '../types';
import type { PanelService } from './panel';

/** The panel one bulk action opened, followed until it settles. */
export interface BulkPanel {
  /** Whether the panel is still the action's */
  own(): boolean;
  /** The work begins: the panel is held until it ends */
  start(): void;
  /** The work ends, having changed something or not */
  finish(changed: boolean): void;
  /** Whether anything changed, once the panel is closed and the work done */
  settled: Promise<boolean>;
}

/**
 * The accounts selected that the caller writes, and how many others were
 * left out: an account in transit, or in a branch only read, is listed
 * as well, and its card offers neither action.
 *
 * @param rights what the caller may do
 * @param translator the words of the sentence saying who was left out
 * @param entity the entity listed
 * @param selected the selection, by identifier
 */
export function bulkWritable(
  rights: Rights,
  translator: Translator,
  entity: EntityDescriptor,
  selected: [string, Entry][]
): { kept: [string, Entry][]; leftOut: string | undefined } {
  return bulkKept(
    translator,
    selected,
    entry => !!entry.dn && rights.writes(entity, entry),
    'bulk.leftOut'
  );
}

/**
 * The entries selected that the caller may delete, and how many others were
 * left out: an account in transit, or an entry in a branch only read, is
 * listed as well, and deleting it is not the caller's to ask.
 *
 * @param rights what the caller may do
 * @param translator the words of the sentence saying who was left out
 * @param entity the entity listed
 * @param selected the selection, its entries with their identifiers
 */
export function bulkDeletable(
  rights: Rights,
  translator: Translator,
  entity: EntityDescriptor,
  selected: [string, Entry][]
): { kept: [string, Entry][]; leftOut: string | undefined } {
  return bulkKept(
    translator,
    selected,
    entry => !!entry.dn && rights.deletes(entity, entry),
    'bulk.leftOutEntries'
  );
}

/**
 * The entries selected that the caller may move to another organization
 * (#417), and how many others were left out: those of a branch the caller
 * does not write, which the server would refuse, and those waiting in
 * transit, which are claimed (see `Rights.moves`).
 *
 * @param rights what the caller may do
 * @param translator the words of the sentence saying who was left out
 * @param entity the entity listed
 * @param selected the selection, its entries with their identifiers
 */
export function bulkMovable(
  rights: Rights,
  translator: Translator,
  entity: EntityDescriptor,
  selected: [string, Entry][]
): { kept: [string, Entry][]; leftOut: string | undefined } {
  return bulkKept(
    translator,
    selected,
    entry => rights.moves(entity, entry),
    'bulk.leftOutMove'
  );
}

/**
 * The accounts selected the caller may give a password to (#412), and how
 * many others were left out, those whose card offers no Reset password:
 * those of a branch the caller only reads, those waiting in transit unless
 * the caller writes a branch above it, and, for a helpdesk, those of a
 * branch they do not help, their own account among them (see
 * `Rights.setsPassword`).
 *
 * @param rights what the caller may do
 * @param translator the words of the sentence saying who was left out
 * @param entity the entity listed
 * @param selected the selection, its entries with their identifiers
 */
export function bulkPasswordSettable(
  rights: Rights,
  translator: Translator,
  entity: EntityDescriptor,
  selected: [string, Entry][]
): { kept: [string, Entry][]; leftOut: string | undefined } {
  return bulkKept(
    translator,
    selected,
    entry => rights.setsPassword(entity, entry),
    'bulk.leftOutPasswords'
  );
}

/**
 * The selection narrows to the entries a rule keeps, and the sentence
 * saying how many were left out.
 *
 * @param translator the words of the sentence saying who was left out
 * @param selected the selection, its entries with their identifiers
 * @param keeps whether the caller may act on this entry
 * @param key the sentence to say, whose noun is the entity's kind
 */
function bulkKept(
  translator: Translator,
  selected: [string, Entry][],
  keeps: (entry: Entry) => boolean,
  key: string
): { kept: [string, Entry][]; leftOut: string | undefined } {
  const kept = selected.filter(([, entry]) => keeps(entry));
  const count = selected.length - kept.length;
  return {
    kept,
    leftOut: count ? translator.t(key, { count }) : undefined,
  };
}

/**
 * Opened for one action: the panel's close, or its replacement, settles
 * it unless its work is under way, which settles it once done. Called once
 * the action's panel is open.
 *
 * @param panel the side panel
 * @returns `own`, whether the panel is still the action's, `start` and
 *   `finish` around the work, and `settled`, its outcome once known
 */
export function bulkPanel(panel: PanelService): BulkPanel {
  let closed = false;
  let running = false;
  let changed = false;
  let settle = (_changed: boolean): void => undefined;
  const settled = new Promise<boolean>(resolve => (settle = resolve));
  panel.whenClosed((): void => {
    closed = true;
    if (!running) settle(changed);
  });
  return {
    own: () => !closed,
    start: (): void => {
      running = true;
      // Escape and Cancel would leave the work going, unseen; a reload
      // would stop it halfway, and the browser asks first.
      panel.setGuard((): boolean => !running);
      panel.setDirty((): boolean => running);
    },
    finish: (done: boolean): void => {
      running = false;
      changed ||= done;
      if (closed) settle(changed);
      else {
        panel.setGuard(null);
        panel.setDirty(null);
      }
    },
    settled,
  };
}

/**
 * The progress a bulk action shows while it works, hidden until it starts:
 * a line a screen reader is told, and a bar.
 *
 * @param total how many entries the work goes through
 */
export function bulkProgressMarkup(total: number): SafeHtml {
  return html`
    <div data-bulk-progress hidden>
      <p class="dc-hint" role="status"></p>
      <div class="dc-progress" role="progressbar" aria-valuemin="0"
        aria-valuemax="${total}" aria-valuenow="0">
        <div class="dc-progress-bar"></div>
      </div>
    </div>`;
}

/**
 * Count the entries done on the progress of {@link bulkProgressMarkup},
 * showing it.
 *
 * @param body the panel's body holding it
 * @param line what the line says: `done` of `total`
 * @param done how many are done
 * @param total how many the work goes through
 */
export function bulkCount(
  body: HTMLElement,
  line: string,
  done: number,
  total: number
): void {
  const progress = body.querySelector<HTMLElement>('[data-bulk-progress]');
  if (!progress) return;
  progress.hidden = false;
  const status = progress.querySelector<HTMLElement>('[role="status"]');
  if (status) status.textContent = line;
  progress
    .querySelector('.dc-progress')
    ?.setAttribute('aria-valuenow', String(done));
  const bar = progress.querySelector<HTMLElement>('.dc-progress-bar');
  if (bar) bar.style.width = `${Math.round((done / total) * 100)}%`;
}

/**
 * Those refused, each with why, in place of the action's form, with who was
 * left out still said; Close settles the action.
 *
 * @param body the panel's body
 * @param words what is said: who was left out, the heading over the
 *   refusals, and Close
 * @param refused one line an entry refused
 * @param close closes the panel
 */
export function bulkRefusals(
  body: HTMLElement,
  words: { leftOut?: string; heading: string; close: string },
  refused: string[],
  close: () => void
): void {
  render(
    body,
    html`
      <div class="dc-form">
        ${words.leftOut ? html`<p class="dc-hint">${words.leftOut}</p>` : ''}
        <p>${words.heading}</p>
        <ul class="dc-confirm-items">${refused.map(
          line => html`<li>${line}</li>`
        )}</ul>
        <div class="dc-form-actions">
          <button type="button" class="dc-button dc-button-primary" data-close>${
            words.close
          }</button>
        </div>
      </div>`
  );
  body.querySelector('[data-close]')?.addEventListener('click', close);
}
