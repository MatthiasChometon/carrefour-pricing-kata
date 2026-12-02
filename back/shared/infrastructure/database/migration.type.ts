export type MigrationFile = {
  version: string;
  name: string;
  checksum: string;
  sql: string;
};

export type AppliedMigration = {
  version: string;
  name: string;
};
