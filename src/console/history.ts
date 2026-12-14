/**
 * What the History page and the cards share of the History (#419): how its
 * records are named, and the section of a card, offered only by a server
 * that serves the History.
 *
 * @module twake-directory-manager/console/history
 */

import { CARD_PAGE, HistorySection } from '../components/HistoryFeed';
import type { HistoryNaming } from '../components/HistoryList';
import { parseRule } from '../api/ruleGroups';
import { dnPath, readFailure } from '../format';
import type { ConsoleContext } from './context';
import { ruleWords } from './ruleGroups';

/**
 * How the records are named, in the interface's language now: without the
 * attributes the console hides, a group's rule as its card says it (#453),
 * without the server's placeholder member (#463).
 *
 * @param ctx the console
 */
export function historyNaming(ctx: ConsoleContext): HistoryNaming {
  return {
    translator: ctx.translator(),
    entities: ctx.entities(),
    pathOf: (dn: string): string =>
      dnPath(dn, ctx.api.organizationRoot, ctx.api.organizationPathSeparator),
    organizationRoot: ctx.api.organizationRoot,
    relationHref: (dn: string): string | undefined => ctx.relationHref(dn),
    hides: (name: string): boolean => ctx.api.settings.hides(name),
    placeholder: ctx.api.groupPlaceholder,
    ruleAttribute: ctx.api.rules.attribute,
    ruleWords: (raw: string): string => ruleWords(ctx, parseRule(raw)),
  };
}

/**
 * The History section of an entry's card, none when the server serves no
 * History. The server shows the caller the records of the branches they
 * read, and follows the entry across its renames and moves by its
 * `entryUUID`, read live as the caller: an entry it cannot read so answers
 * 404, said here as a History that cannot be followed, not as the entry
 * gone, which the card shows. An entry deleted for good has no card, so its
 * last record is found on the History page only.
 *
 * @param ctx the console
 * @param dn the entry
 */
export function historySection(
  ctx: ConsoleContext,
  dn: string | undefined
): HistorySection | undefined {
  if (!dn || !ctx.api.audit.served) return undefined;
  return new HistorySection({
    naming: historyNaming(ctx),
    load: cursor => ctx.api.audit.page({ entry: dn }, CARD_PAGE, cursor),
    failure: err =>
      (err as { status?: number }).status === 404
        ? { message: ctx.t('history.notFollowed') }
        : readFailure(err, ctx.translator()),
    report: ctx.report,
  });
}
