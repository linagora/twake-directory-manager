/**
 * ldap-rest's `core/twake/lifecycleSchedule` (2.10.0), as its configuration
 * names it (`features.lifecycle`): the dates it disables and deletes accounts
 * on, and what falls due in the coming days, read for the Overview's
 * _Upcoming_ (#427). The console schedules nothing itself: it shows the dates
 * and writes them on the account; the server's task acts on them, and
 * publishes the reminders as events, never mails.
 *
 * @module twake-directory-manager/api/lifecycle
 */

import type { EntityDescriptor } from '../types';

/** The attributes of one entity, as the server reads them. */
export interface LifecycleAttributes {
  status?: string;
  disableDate?: string;
  deletionDate?: string;
  reminderDays?: string;
}

/** What `features.lifecycle` says. */
export interface LifecycleFeature {
  /** Whether the task runs: nothing is shown of it otherwise */
  enabled?: boolean;
  intervalSeconds?: number;
  reminderDays?: number[];
  /** By the plural name of each entity whose schema carries the dates */
  entities?: Record<string, LifecycleAttributes>;
  endpoints?: { upcoming?: string };
}

/**
 * An account with a date in the window, as `upcoming` lists it. From
 * linagora/ldap-rest#909, it carries its organization link too, under the
 * attribute of the users schema's `organizationLink` role
 * (`twakeDepartmentLink`), which the rights on it are judged by.
 */
export interface UpcomingEntry {
  [attribute: string]: string | string[] | undefined;
  dn: string;
  /** Its identifier, the value of the entity's main attribute */
  id: string;
  /** The entity's singular name */
  entity: string;
  displayName?: string;
  /** Its disable date, as stored, when it falls in the window */
  disableOn?: string;
  /** Its deletion date, as stored, when it falls in the window */
  deletionDate?: string;
}

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/** The task's dates and its upcoming view; none until the configuration is read. */
export class LifecycleRoutes {
  private feature?: LifecycleFeature;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the routes from the configuration's `features.lifecycle`.
   *
   * @param feature it, none for a server without the plugin
   */
  discover(feature?: LifecycleFeature): void {
    // The plugin loaded with its task off acts on no date: a card saying
    // "Will be disabled on…" would promise what nothing does.
    this.feature =
      feature?.enabled === true && feature.endpoints?.upcoming
        ? feature
        : undefined;
  }

  /**
   * Whether the server's task runs and lists what falls due: nothing is
   * shown otherwise.
   */
  get served(): boolean {
    return !!this.feature;
  }

  /**
   * The disable and deletion dates of an entity, as the server acts on them:
   * an option may name the disable date's attribute in place of its role.
   * None on a server without the plugin, which acts on no date.
   *
   * @param entity the entity
   */
  dates(entity: EntityDescriptor): { disable?: string; deletion?: string } {
    const own = this.feature?.entities?.[entity.pluralName];
    return { disable: own?.disableDate, deletion: own?.deletionDate };
  }

  /**
   * The accounts the caller reads with a date falling within the coming
   * days, today included.
   *
   * @param days the window
   */
  async upcoming(
    days: number
  ): Promise<{ entries: UpcomingEntry[]; truncated: boolean }> {
    const path = this.feature?.endpoints?.upcoming;
    if (!path) throw new Error('The server schedules no lifecycle action');
    const answer = await this.call<{
      upcoming?: UpcomingEntry[];
      truncated?: boolean;
    }>(`${path}?days=${days}`);
    return { entries: answer.upcoming ?? [], truncated: !!answer.truncated };
  }
}
