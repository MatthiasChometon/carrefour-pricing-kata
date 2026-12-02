/**
 * Where the end-to-end stack runs: a dedicated database, the API and the production front on
 * their own ports, so a run never touches the development database or servers. Every value can be
 * overridden through the environment (parallel runs on one machine, CI service names).
 */
export type StackSettings = {
  /** The dedicated database, created when missing, migrated and seeded before every run. */
  databaseUrl: string;
  apiPort: number;
  frontPort: number;
  apiOrigin: string;
  frontOrigin: string;
  /** Test-only signing key shared by the API and the BFF; never used outside this stack. */
  jwtSecret: string;
};

const DEFAULT_DATABASE_URL = 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice_e2e';
const DEFAULT_API_PORT = 4080;
const DEFAULT_FRONT_PORT = 3080;
const TEST_ONLY_JWT_SECRET = 'e2e-only-signing-key-never-used-outside-the-e2e-stack';

const portFrom = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value === '') {
    return fallback;
  }
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid port: ${value}`);
  }
  return port;
};

export const readStackSettings = (env: NodeJS.ProcessEnv = process.env): StackSettings => {
  const apiPort = portFrom(env['E2E_API_PORT'], DEFAULT_API_PORT);
  const frontPort = portFrom(env['E2E_FRONT_PORT'], DEFAULT_FRONT_PORT);
  return {
    databaseUrl: env['E2E_DATABASE_URL'] ?? DEFAULT_DATABASE_URL,
    apiPort,
    frontPort,
    apiOrigin: `http://127.0.0.1:${apiPort}`,
    frontOrigin: `http://127.0.0.1:${frontPort}`,
    jwtSecret: env['E2E_JWT_SECRET'] ?? TEST_ONLY_JWT_SECRET,
  };
};
