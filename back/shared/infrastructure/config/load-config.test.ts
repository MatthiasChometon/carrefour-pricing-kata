import { describe, expect, it } from 'vitest';
import { InvalidConfigError } from './invalid-config.error.ts';
import { loadConfig } from './load-config.ts';

const validEnvironment = {
  DATABASE_URL: 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice',
  JWT_SECRET: 'a'.repeat(32),
};

describe('loadConfig', () => {
  it('applies the defaults of the optional settings', () => {
    const config = loadConfig(validEnvironment);

    expect(config.values).toEqual({
      database: {
        url: validEnvironment.DATABASE_URL,
        statementTimeoutMs: 5000,
        queryTimeoutMs: 5000,
      },
      port: 4010,
      trustProxy: 0,
      jwt: { secret: validEnvironment.JWT_SECRET, ttlSeconds: 900 },
      corsOrigins: ['http://localhost:3000'],
      logLevel: 'info',
      swaggerEnabled: true,
      rateLimitPerMinute: 100,
    });
  });

  it('freezes the configuration', () => {
    expect(Object.isFrozen(loadConfig(validEnvironment).values)).toBe(true);
  });

  it.each([
    [{ NODE_ENV: 'production' }, false],
    [{ NODE_ENV: 'production', SWAGGER_ENABLED: 'true' }, true],
    [{ NODE_ENV: 'development', SWAGGER_ENABLED: 'false' }, false],
  ])('serves Swagger UI outside production unless told otherwise (%o)', (overrides, enabled) => {
    expect(loadConfig({ ...validEnvironment, ...overrides }).values.swaggerEnabled).toBe(enabled);
  });

  it('lifts the global rate limit for a load-test environment', () => {
    const config = loadConfig({
      ...validEnvironment,
      NODE_ENV: 'test',
      RATE_LIMIT_PROFILE: 'load-test',
    });

    expect(config.values.rateLimitPerMinute).toBe(1_000_000);
  });

  it.each([
    ['production', { NODE_ENV: 'production' }],
    ['development', { NODE_ENV: 'development' }],
    ['unset', {}],
  ])('never lifts the rate limit outside NODE_ENV=test (%s)', (_label, nodeEnvironment) => {
    const load = (): unknown =>
      loadConfig({ ...validEnvironment, ...nodeEnvironment, RATE_LIMIT_PROFILE: 'load-test' });

    expect(load).toThrow(/- RATE_LIMIT_PROFILE: must be standard unless NODE_ENV=test/);
  });

  it('reads the trusted proxy hops and the database timeouts', () => {
    const { values } = loadConfig({
      ...validEnvironment,
      TRUST_PROXY: '1',
      DATABASE_STATEMENT_TIMEOUT_MS: '2000',
      DATABASE_QUERY_TIMEOUT_MS: '3000',
    });

    expect(values.trustProxy).toBe(1);
    expect(values.database).toMatchObject({ statementTimeoutMs: 2000, queryTimeoutMs: 3000 });
  });

  it('reads a comma separated CORS allow-list', () => {
    const config = loadConfig({
      ...validEnvironment,
      CORS_ORIGINS: 'https://oneprice.example.com, http://localhost:3000',
    });

    expect(config.values.corsOrigins).toEqual([
      'https://oneprice.example.com',
      'http://localhost:3000',
    ]);
  });

  it('refuses a JWT secret shorter than 32 characters', () => {
    const load = (): unknown => loadConfig({ ...validEnvironment, JWT_SECRET: 'a'.repeat(31) });

    expect(load).toThrow(InvalidConfigError);
    expect(load).toThrow(/JWT_SECRET: must be at least 32 characters long/);
  });

  it.each([
    ['a missing database URL', { DATABASE_URL: undefined }, 'DATABASE_URL'],
    ['a non PostgreSQL database URL', { DATABASE_URL: 'mysql://localhost/db' }, 'DATABASE_URL'],
    ['a port out of range', { PORT: '70000' }, 'PORT'],
    ['a token lifetime under a minute', { JWT_TTL: '30' }, 'JWT_TTL'],
    ['a CORS origin with a path', { CORS_ORIGINS: 'https://example.com/app' }, 'CORS_ORIGINS'],
    ['an unknown log level', { LOG_LEVEL: 'verbose' }, 'LOG_LEVEL'],
    ['a negative proxy hop count', { TRUST_PROXY: '-1' }, 'TRUST_PROXY'],
    ['a non boolean Swagger flag', { SWAGGER_ENABLED: 'yes' }, 'SWAGGER_ENABLED'],
    [
      'a statement timeout under 100 ms',
      { DATABASE_STATEMENT_TIMEOUT_MS: '10' },
      'DATABASE_STATEMENT_TIMEOUT_MS',
    ],
  ])('refuses %s', (_label, overrides, variable) => {
    const load = (): unknown => loadConfig({ ...validEnvironment, ...overrides });

    expect(load).toThrow(new RegExp(`- ${variable}`));
  });
});
