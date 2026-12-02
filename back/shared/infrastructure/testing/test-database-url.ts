export const testDatabaseUrl = (): string => withDatabaseName(serverUrl(), 'oneprice_test');

export const serverUrl = (): string =>
  process.env['DATABASE_URL'] ?? 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice';

export const withDatabaseName = (url: string, databaseName: string): string => {
  const parsed = new URL(url);
  parsed.pathname = `/${databaseName}`;
  return parsed.toString();
};
