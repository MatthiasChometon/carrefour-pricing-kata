export class MigrationChecksumError extends Error {
  constructor(version: string, name: string) {
    super(
      `Migration ${version}_${name} was modified after being applied. ` +
        'Applied migrations are immutable: add a new migration instead.',
    );
    this.name = 'MigrationChecksumError';
  }
}
