export class InvalidConfigError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`Invalid configuration, the API refuses to start:\n- ${issues.join('\n- ')}`);
    this.name = 'InvalidConfigError';
  }
}
