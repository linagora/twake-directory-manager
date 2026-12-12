/**
 * The routes of ldap-rest's `core/ldap/passwordPolicy`, as its configuration
 * names them: where the policies are managed and applied to an account,
 * where the lock the directory puts on an account after failed sign-ins
 * (`pwdAccountLockedTime`) is told and lifted, and where the locked accounts
 * and the passwords expiring soon are listed (#426).
 *
 * @module twake-directory-manager/api/passwordPolicy
 */

/** Whether the directory has locked an account, and since when. */
export interface AccountLock {
  locked: boolean;
  /**
   * ISO-8601; null for no lock, and for the "locked forever" marker
   * (`000001010000Z`) an administrator or SCIM sets, which carries no date
   */
  lockedAt: string | null;
  /** Failed sign-ins the directory still holds (`pwdFailureTime`) */
  failures: number;
}

/**
 * What `password-status` says of an account's password besides its lock:
 * when it expires, and the policy the directory applies to it.
 */
export interface PasswordStatus extends AccountLock {
  /** When the password expires, ISO-8601; null when it does not */
  expiresAt?: string | null;
  /** Whether it has expired, as the server judged it when asked */
  expired?: boolean;
  /**
   * The DN of the policy the directory applies: the one the account names,
   * else the default one; null when the server cannot say which
   */
  policy?: string | null;
  /**
   * The DN of the policy the account names (`pwdPolicySubentry`), null when
   * it names none and follows the default one (linagora/ldap-rest#913)
   */
  assignedPolicy?: string | null;
}

/**
 * An account either list names, with its organization link when it has one,
 * under the attribute the server's `--ldap-organization-link-attribute`
 * names (linagora/ldap-rest#911), which the users' schema gives the
 * `organizationLink` role.
 */
export interface ListedAccount {
  dn: string;
  uid?: string;
  displayName?: string;
  mail?: string;
  [attribute: string]: unknown;
}

/** An account `locked-accounts` lists. */
export interface LockedAccount extends ListedAccount {
  /** ISO-8601; none for the "locked forever" marker `000001010000Z` */
  lockedAt?: string;
  /** Failed sign-ins the directory still holds */
  failureCount?: number;
}

/** An account `expiring-soon` lists. */
export interface ExpiringAccount extends ListedAccount {
  /** ISO-8601 */
  expiresAt: string;
  daysUntilExpiration: number;
}

/** What a list answered, bounded by `limit` (linagora/ldap-rest#912). */
export interface Listing<T extends ListedAccount> {
  accounts: T[];
  /** Whether more matched than the server gave */
  truncated: boolean;
}

/**
 * Whether the directory set the lock itself, after failed sign-ins. It keeps
 * no trace of who set a lock: one it set follows failures, which stay on the
 * account while it is locked, so a lock held with none was written by an
 * administrator or a provisioning tool — the "locked forever" marker
 * `000001010000Z`, which carries no date, or a date some tool chose.
 *
 * @param lock the account's, if read
 */
export const lockedByFailures = (lock?: AccountLock): boolean =>
  !!lock?.locked && !!lock.lockedAt && lock.failures > 0;

/** A request through the client, rejecting with the answer's `status`. */
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

/**
 * An account's lock, read and lifted by DN: the server builds a DN from a
 * bare identifier under its own users' base, which need not be the
 * account's. Read without the route that lifts it, when the server serves
 * none: the card still tells the lock.
 */
export class AccountLocks {
  /**
   * @param paths the server's routes, `:id` standing for the account
   * @param call the client's request
   */
  constructor(
    private readonly paths: { status: string; unlock?: string },
    private readonly call: Call
  ) {}

  /**
   * Whether the directory has locked an account, when its password expires
   * and which policy applies to it.
   */
  async read(dn: string): Promise<PasswordStatus> {
    const status = await this.call<{
      isLocked?: boolean;
      lockedAt?: string | null;
      failureCount?: number;
      expiresAt?: string | null;
      isExpired?: boolean;
      policy?: string | null;
      assignedPolicy?: string | null;
    }>(this.path(this.paths.status, dn));
    return {
      locked: !!status.isLocked,
      lockedAt: status.lockedAt ?? null,
      failures: status.failureCount ?? 0,
      expiresAt: status.expiresAt ?? null,
      expired: !!status.isExpired,
      policy: status.policy ?? null,
      assignedPolicy: status.assignedPolicy ?? null,
    };
  }

  /** Whether the server lifts a lock. */
  get unlocks(): boolean {
    return !!this.paths.unlock;
  }

  /** Lift the lock; an account that is not locked is left as it is. */
  async unlock(dn: string): Promise<void> {
    if (!this.paths.unlock) throw new Error('The server lifts no lock');
    await this.call(this.path(this.paths.unlock, dn), { method: 'POST' });
  }

  private path(route: string, dn: string): string {
    return accountPath(route, dn);
  }
}

/**
 * A route naming an account by DN, encoded whole: the server reads an
 * identifier holding `=` as a DN, and builds one from a bare identifier
 * under its own users' base, which need not be the account's.
 */
function accountPath(route: string, dn: string): string {
  return route.replace(':id', encodeURIComponent(dn));
}

/** A list's route asking for `limit` accounts at most. */
function bounded(route: string, limit: number): string {
  return `${route}${route.includes('?') ? '&' : '?'}limit=${limit}`;
}

/** The routes the feature serves; none until the configuration is read. */
export class PasswordPolicyRoutes {
  /** Where the policies are listed, when they are managed */
  policies?: string;
  /** The accounts' locks, when the server tells them */
  locks?: AccountLocks;
  /** Where the locked accounts are listed */
  private lockedRoute?: string;
  /** Where the passwords expiring soon are listed */
  private expiringRoute?: string;
  /** Where a policy is applied to an account */
  private assignRoute?: string;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the routes from the configuration's `features.ldapPasswordPolicy`.
   *
   * @param endpoints its `endpoints`, none for a server without the feature
   */
  discover(endpoints?: Record<string, string | undefined>): void {
    const {
      listPolicies,
      getUserStatus,
      unlockUser,
      getLockedAccounts,
      getExpiringSoon,
      assignPolicy,
    } = endpoints ?? {};
    this.policies = listPolicies;
    this.lockedRoute = getLockedAccounts;
    this.expiringRoute = getExpiringSoon;
    this.assignRoute = assignPolicy;
    this.locks = getUserStatus
      ? new AccountLocks(
          { status: getUserStatus, unlock: unlockUser },
          this.call
        )
      : undefined;
  }

  /**
   * The route of the policies, or of the one named.
   *
   * @param cn the policy's name
   */
  policy(cn?: string): string {
    if (!this.policies)
      throw new Error('The server manages no password policy');
    return cn === undefined
      ? this.policies
      : `${this.policies}/${encodeURIComponent(cn)}`;
  }

  /** Whether the server lists the locked accounts. */
  get listsLocked(): boolean {
    return !!this.lockedRoute;
  }

  /** Whether the server lists the passwords expiring soon. */
  get listsExpiring(): boolean {
    return !!this.expiringRoute;
  }

  /** Whether the server applies a policy to an account. */
  get assigns(): boolean {
    return !!this.assignRoute;
  }

  /**
   * The accounts of the caller's branches locked now, at most `limit`, the
   * latest first. The server leaves out the "locked forever" marker an
   * administrator sets and the locks whose duration has run out
   * (linagora/ldap-rest#910), but lists a date a tool wrote with no failure
   * held, which {@link lockedByFailures} tells apart. It stops at `limit` in
   * the directory's order: the accounts are sorted here, among those read.
   *
   * @param limit the most accounts the server is asked for
   */
  async lockedAccounts(limit: number): Promise<Listing<LockedAccount>> {
    if (!this.lockedRoute) throw new Error('The server lists no lock');
    const answer = await this.call<{
      accounts?: LockedAccount[];
      truncated?: boolean;
    }>(bounded(this.lockedRoute, limit));
    return {
      accounts: (answer.accounts ?? []).sort((a, b) =>
        String(b.lockedAt).localeCompare(String(a.lockedAt))
      ),
      truncated: !!answer.truncated,
    };
  }

  /**
   * The accounts of the caller's branches whose password expires within the
   * server's warning period (`--ppolicy-warn-days`), the `limit` soonest, as
   * the server sorts them, and that period: asked without `days`, so that
   * the server's is the one said. One expired already is not listed.
   *
   * @param limit the most accounts the server is asked for
   */
  async expiringSoon(
    limit: number
  ): Promise<Listing<ExpiringAccount> & { days: number }> {
    if (!this.expiringRoute) throw new Error('The server lists no expiry');
    const answer = await this.call<{
      warningDays?: number;
      users?: ExpiringAccount[];
      truncated?: boolean;
    }>(bounded(this.expiringRoute, limit));
    return {
      days: answer.warningDays ?? 0,
      accounts: answer.users ?? [],
      truncated: !!answer.truncated,
    };
  }

  /**
   * Apply a policy to an account, or take it back to the default one.
   *
   * @param dn the account
   * @param cn the policy's name; null for the default policy
   */
  async assign(dn: string, cn: string | null): Promise<void> {
    if (!this.assignRoute) throw new Error('The server applies no policy');
    await this.call(accountPath(this.assignRoute, dn), {
      method: 'PUT',
      body: JSON.stringify({ policy: cn }),
    });
  }
}
