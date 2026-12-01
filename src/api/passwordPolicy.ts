/**
 * The routes of ldap-rest's `core/ldap/passwordPolicy`, as its configuration
 * names them: where the policies are managed, and where the lock the
 * directory puts on an account after failed sign-ins
 * (`pwdAccountLockedTime`) is told and lifted.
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

  /** Whether the directory has locked an account. */
  async read(dn: string): Promise<AccountLock> {
    const status = await this.call<{
      isLocked?: boolean;
      lockedAt?: string | null;
      failureCount?: number;
    }>(this.path(this.paths.status, dn));
    return {
      locked: !!status.isLocked,
      lockedAt: status.lockedAt ?? null,
      failures: status.failureCount ?? 0,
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
    return route.replace(':id', encodeURIComponent(dn));
  }
}

/** The routes the feature serves; none until the configuration is read. */
export class PasswordPolicyRoutes {
  /** Where the policies are listed, when they are managed */
  policies?: string;
  /** The accounts' locks, when the server tells them */
  locks?: AccountLocks;

  /** @param call the client's request */
  constructor(private readonly call: Call) {}

  /**
   * Take the routes from the configuration's `features.ldapPasswordPolicy`.
   *
   * @param endpoints its `endpoints`, none for a server without the feature
   */
  discover(endpoints?: Record<string, string | undefined>): void {
    const { listPolicies, getUserStatus, unlockUser } = endpoints ?? {};
    this.policies = listPolicies;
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
}
