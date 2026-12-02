/** Two sections given for one token: Nest would keep the last one without a word. */
export class DuplicateConfigSectionError extends Error {
  constructor(token: string) {
    super(`The configuration section ${token} is registered twice.`);
    this.name = 'DuplicateConfigSectionError';
  }
}
