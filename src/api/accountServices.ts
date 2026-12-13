/**
 * ldap-rest's `core/twake/accountServices` (2.10.0), as its configuration
 * names it (`features.accountServices`): the state of an account's Twake
 * services — its mailbox, its calendar, its Workplace instance — and the
 * setup of one again (#420). The server advertises it once an integration
 * (`core/twake/james`, `calendar`, `instances`) is loaded; the console
 * shows nothing of it otherwise.
 *
 * @module twake-directory-manager/api/accountServices
 */

/** One service of an account, as the server answers it. */
export interface ServiceStatus {
  /** `mail`, `calendar` or `workplace` */
  service: string;
  /** `ready`, `pending` (being set up), `missing` (not set up) or `error` */
  state: string;
  /** Why, with an `error` */
  message?: string;
  /** The address of the account's instance, once ready */
  url?: string;
}

/** What `features.accountServices` says. */
export interface AccountServicesFeature {
  enabled?: boolean;
  services?: string[];
  endpoints?: { list?: string; setup?: string };
}

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/** Whether an answer reads as a service's status. */
function isStatus(value: unknown): value is ServiceStatus {
  const status = value as Partial<ServiceStatus> | null;
  return (
    !!status &&
    typeof status.service === 'string' &&
    typeof status.state === 'string'
  );
}

/** The services' routes; none until the configuration is read. */
export class ServiceRoutes {
  private list?: string;
  private setupRoute?: string;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the routes from the configuration's `features.accountServices`.
   *
   * @param feature it, none for a server without an integration
   */
  discover(feature?: AccountServicesFeature): void {
    const { list, setup } =
      feature?.enabled === true ? (feature.endpoints ?? {}) : {};
    this.list = list?.includes(':id') ? list : undefined;
    this.setupRoute =
      this.list && setup?.includes(':id') && setup.includes(':service')
        ? setup
        : undefined;
  }

  /** Whether the server tells the state of an account's services. */
  get served(): boolean {
    return !!this.list;
  }

  /** Whether it sets a service up again. */
  get setsUp(): boolean {
    return !!this.setupRoute;
  }

  /**
   * The state of each service the account is meant to have.
   *
   * @param uid the account's `uid`, by which the server finds it
   */
  async read(uid: string): Promise<ServiceStatus[]> {
    if (!this.list) throw new Error('The server tells no account service');
    const answer = await this.call<unknown>(
      this.list.replace(':id', encodeURIComponent(uid))
    );
    if (!Array.isArray(answer))
      throw new Error('The server answered no list of services');
    return answer.filter(isStatus);
  }

  /**
   * Do again what the account's creation does for one service.
   *
   * @param uid the account's `uid`
   * @param service the service's name
   * @returns its state afterwards; `error` when the service failed
   */
  async setup(uid: string, service: string): Promise<ServiceStatus> {
    if (!this.setupRoute) throw new Error('The server sets up no service');
    const answer = await this.call<unknown>(
      // The service first: an identifier holding `:service` stays as it is
      this.setupRoute
        .replace(':service', encodeURIComponent(service))
        .replace(':id', encodeURIComponent(uid)),
      { method: 'POST' }
    );
    if (!isStatus(answer)) throw new Error('The server answered no status');
    return answer;
  }
}
