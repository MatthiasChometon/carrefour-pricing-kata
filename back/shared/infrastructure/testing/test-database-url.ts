const DEFAULT_TEST_DATABASE = 'oneprice_test';
/** Plain identifiers only: the name ends up in `create database`, which takes no placeholder. */
const DATABASE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;

/**
 * The database the integration and e2e tests recreate; TEST_DATABASE_NAME lets two checkouts run
 * their suites side by side on the same PostgreSQL server.
 */
export const testDatabaseName = (): string => {
  const name = process.env['TEST_DATABASE_NAME'] ?? DEFAULT_TEST_DATABASE;
  if (!DATABASE_NAME.test(name)) {
    throw new Error(`TEST_DATABASE_NAME must be a lowercase identifier, got "${name}".`);
  }
  return name;
};

export const testDatabaseUrl = (): string => withDatabaseName(serverUrl(), testDatabaseName());

export const serverUrl = (): string =>
  process.env['DATABASE_URL'] ?? 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice';

export const withDatabaseName = (url: string, databaseName: string): string => {
  const parsed = new URL(url);
  parsed.pathname = `/${databaseName}`;
  return parsed.toString();
};
