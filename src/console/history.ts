/**
 * What the History page and the cards share of the History (#419): how its
 * records are named, and the section of a card, offered only by a server
 * that serves the History.
 *
 * @module twake-directory-manager/console/history
 */

import {
  CARD_PAGE,
  type HistoryNaming,
  HistorySection,
} from '../components/HistoryList';
import { dnPath, readFailure } from '../format';
import type { ConsoleContext } from './context';

/**
 * How the records are named, in the interface's language now.
 *
 * @param ctx the console
 */
export function historyNaming(ctx: ConsoleContext): HistoryNaming {
  return {
    translator: ctx.translator(),
    entities: ctx.entities(),
    pathOf: (dn: string): string =>
      dnPath(dn, ctx.api.organizationRoot, ctx.api.organizationPathSeparator),
    relationHref: (dn: string): string | undefined => ctx.relationHref(dn),
  };
}

/**
 * The History section of an entry's card, none when the server serves no
 * History. The server shows the caller the records of the branches they
 * read, and follows the entry across its renames and moves.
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
    failure: err => readFailure(err, ctx.translator()).message,
    report: ctx.report,
  });
}
