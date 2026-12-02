import type { AuthConfigValues } from './auth-config-values.type.ts';

/** The validated, frozen settings of the auth slice; the class doubles as the injection token. */
export class AuthConfig {
  readonly values: AuthConfigValues;

  constructor(values: AuthConfigValues) {
    this.values = Object.freeze(values);
  }
}
