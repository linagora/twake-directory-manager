/**
 * _Services_ on an account's card (#420), offered only by a server that
 * tells the state of an account's Twake services
 * (`features.accountServices`), and only on an account: not on a group, an
 * organization or reference data, which have none.
 *
 * @module twake-directory-manager/console/services
 */

import type { ServiceStatus } from '../api/accountServices';
import { ServicesSection } from '../components/ServicesSection';
import { entryValue } from '../format';
import type { EntityDescriptor, Entry } from '../types';
import type { ConsoleContext } from './context';

/**
 * The section, none where the console does not offer it.
 *
 * @param ctx the console
 * @param entity the entry's entity
 * @param entry the entry, as read
 * @param reference whether its entity is reference data
 * @param canWrite whether the caller may write it, offered _Set up again_;
 *   the server judges it again
 */
export function servicesSection(
  ctx: ConsoleContext,
  entity: EntityDescriptor,
  entry: Entry,
  reference: boolean,
  canWrite: boolean
): ServicesSection | undefined {
  const services = ctx.api.services;
  // An account: an entity holding a password, not reference data
  const account = entity.kind === 'flat' && !!entity.password && !reference;
  if (!services.served || !account) return undefined;
  // The server finds the account by its uid, across the directory
  const value = entryValue(entry, 'uid');
  const uid = String((Array.isArray(value) ? value[0] : value) ?? '');
  if (!uid) return undefined;
  return new ServicesSection({
    translator: ctx.translator(),
    load: () => services.read(uid),
    setup:
      canWrite && services.setsUp
        ? (service: string): Promise<ServiceStatus> =>
            services.setup(uid, service)
        : undefined,
    toast: (message, isError) => ctx.toast(message, isError),
    report: ctx.report,
  });
}
