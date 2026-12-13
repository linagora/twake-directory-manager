/**
 * What the deployment decided about the console, as the image's
 * `consoleSettings` plugin serves it under the configuration's
 * `features.console` (docker/consoleSettings.mjs).
 *
 * @module twake-directory-manager/api/consoleSettings
 */

import { readAppList } from '../console/apps';
import type {
  AppLink,
  ConsoleFeatures,
  LocalizedText,
  SchemaAttribute,
} from '../types';

/** The deployment's settings; none until the configuration is read. */
export class ConsoleSettings {
  private nameFormat?: string;
  private apps: AppLink[] = [];
  private rules?: LocalizedText;
  /** Lowercased */
  private hidden = new Set<string>();

  /**
   * Take the settings from the configuration.
   *
   * @param features its `features.console`, none for a bare ldap-rest
   * @param origin the API's, which an application's relative link is read
   *   against
   */
  read(features: ConsoleFeatures | undefined, origin: string): void {
    this.nameFormat = features?.fullNameFormat || undefined;
    this.apps = readAppList(features?.appList, origin);
    this.rules = features?.passwordRules || undefined;
    this.hidden = new Set(
      (features?.hiddenAttributes || []).map(name => name.toLowerCase())
    );
  }

  /**
   * How a full name is written from its parts (`DM_CONSOLE_FULL_NAME_FORMAT`):
   * `{givenName}` and `{surname}` stand for the attributes of those roles.
   * Undefined when the deployment says nothing.
   */
  get fullNameFormat(): string | undefined {
    return this.nameFormat;
  }

  /** The Workplace's applications (`DM_CONSOLE_APP_LIST`), checked */
  get appList(): AppLink[] {
    return this.apps;
  }

  /** What the directory asks of a password (`DM_CONSOLE_PASSWORD_RULES`) */
  get passwordRules(): LocalizedText | undefined {
    return this.rules;
  }

  /**
   * Whether the deployment hides an attribute from the forms, cards, lists
   * and CSV files (`DM_CONSOLE_HIDDEN_ATTRIBUTES`). A group's membership
   * rule is left out of them too: a JSON document no one types, which the
   * group's form and card show their own way (#428).
   *
   * @param name the attribute, in any case
   * @param attr its schema, when known
   */
  hides(name: string, attr?: SchemaAttribute): boolean {
    return (
      this.hidden.has(name.toLowerCase()) ||
      [attr?.role ?? []].flat().includes('membershipRule')
    );
  }
}
