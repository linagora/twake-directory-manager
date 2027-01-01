/**
 * The answer of `GET /v1/config`, as the client reads it: the entities and
 * the features of the plugins the server loaded. Kept apart from the client,
 * which only turns it into entity descriptors and routes.
 *
 * @module twake-directory-manager/api/config
 */

import type { ConsoleFeatures, EntitySchema, LocalizedText } from '../types';
import type { AccountServicesFeature } from './accountServices';
import type { AuditFeature } from './audit';
import type { LifecycleFeature } from './lifecycle';
import type { RuleGroupsFeature } from './ruleGroups';
import type { TrashFeature } from './trash';

/** One entity of ldap-rest's `core/ldap/flatGeneric`. */
export interface FlatResource {
  name: string;
  singularName: string;
  pluralName: string;
  label?: LocalizedText;
  singularLabel?: LocalizedText;
  mainAttribute: string;
  base: string;
  schema: EntitySchema;
  /** Its routes; `rename` changes an entry's identifier (#410) */
  endpoints?: { rename?: string };
}

/** `GET /v1/config`. */
export interface ConfigResponse {
  apiPrefix: string;
  ldapBase: string;
  features: {
    ldapFlatGeneric?: { flatResources?: FlatResource[] };
    ldapGroups?: {
      enabled?: boolean;
      base?: string;
      mainAttribute?: string;
      schema?: EntitySchema;
      endpoints?: { rename?: string };
      /** The placeholder member, from linagora/ldap-rest#961 */
      dummyUser?: string;
    };
    ldapOrganizations?: {
      enabled?: boolean;
      topOrganization?: string;
      organizationClass?: string[];
      pathSeparator?: string;
      endpoints?: { search?: string; move?: string };
      schema?: EntitySchema;
    };
    openidconnect?: { endpoints?: { logout?: string } };
    /** ldap-rest's `core/auth/saml`, from 2.16.0 */
    saml?: { endpoints?: { logout?: string } };
    /** What the image's own plugin says about the console itself */
    console?: ConsoleFeatures;
    externalUsersInGroups?: {
      enabled?: boolean;
      branch?: string;
      rdnAttribute?: string;
      managedDomains?: string[];
    };
    /** ldap-rest's `twake/james` */
    james?: { teamMailboxAnyDomain?: boolean };
    /** ldap-rest's `core/ldap/passwordPolicy`, which manages policies from 0.21.0 */
    ldapPasswordPolicy?: { endpoints?: Record<string, string | undefined> };
    /** ldap-rest's `core/ldap/trashApi` */
    trash?: TrashFeature;
    /** ldap-rest's `core/twake/lifecycleSchedule` (2.10.0) */
    lifecycle?: LifecycleFeature;
    /** ldap-rest's `core/ldap/audit` (2.10.0) */
    audit?: AuditFeature;
    /** ldap-rest's `core/twake/accountServices` (2.10.0) */
    accountServices?: AccountServicesFeature;
    /** ldap-rest's `core/ldap/ruleGroups` (2.10.0) */
    ruleGroups?: RuleGroupsFeature;
  };
}
