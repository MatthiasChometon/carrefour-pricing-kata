import type { AppConfigValues } from './app-config-values.type.ts';

/** Validated, frozen runtime configuration; the class doubles as the injection token. */
export class AppConfig {
  readonly values: AppConfigValues;

  constructor(values: AppConfigValues) {
    this.values = Object.freeze(values);
  }
}
