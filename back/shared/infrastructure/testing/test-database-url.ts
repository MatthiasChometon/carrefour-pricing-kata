const DEFAULT_TEST_DATABASE_NAME = 'oneprice_test';

/** Plain lower-case identifier: the name is interpolated into create/drop database statements. */
const SAFE_DATABASE_NAME = /^[a-z_][a-z0-9_]{0,50}$/;

/** The global setup drops this database: the name must say it is a test one. */
const TEST_MARKER = /(^|_)test(_|$)/;

/**
 * TEST_DATABASE_NAME lets two test runs share one PostgreSQL server without dropping each
 * other's database (the global setup recreates it). A name without a `test` segment, or the
 * database DATABASE_URL points at, is refused so a typo can never drop the dev database.
 */
export const testDatabaseName = (): string => {
  const name = process.env['TEST_DATABASE_NAME'] ?? DEFAULT_TEST_DATABASE_NAME;
  if (!SAFE_DATABASE_NAME.test(name)) {
    throw new Error(`TEST_DATABASE_NAME must match ${SAFE_DATABASE_NAME.source}, got "${name}"`);
  }
  if (!TEST_MARKER.test(name)) {
    throw new Error(`TEST_DATABASE_NAME must contain a "test" segment, got "${name}"`);
  }
  if (name === databaseNameOf(serverUrl())) {
    throw new Error(`TEST_DATABASE_NAME must differ from the DATABASE_URL database "${name}"`);
  }
  return name;
};

const databaseNameOf = (url: string): string => decodeURIComponent(new URL(url).pathname.slice(1));

/** Scratch database of the migration runner tests, derived from the test database name. */
export const migrationRunnerDatabaseName = (): string => `${testDatabaseName()}_runner`;

export const testDatabaseUrl = (): string => withDatabaseName(serverUrl(), testDatabaseName());

export const serverUrl = (): string =>
  process.env['DATABASE_URL'] ?? 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice';

export const withDatabaseName = (url: string, databaseName: string): string => {
  const parsed = new URL(url);
  parsed.pathname = `/${databaseName}`;
  return parsed.toString();
};
