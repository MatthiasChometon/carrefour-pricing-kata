import { describe, expect, it } from 'vitest';
import { InvalidConfigError } from './invalid-config.error.ts';
import { CLOUDFLARE_IP_RANGES } from './cloudflare-ip-ranges.constants.ts';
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
      cloudflareIpRanges: undefined,
      jwt: { secret: validEnvironment.JWT_SECRET, ttlSeconds: 900 },
      corsOrigins: ['http://localhost:3000'],
      logLevel: 'info',
      swaggerEnabled: true,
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

  it("trusts Cloudflare's published ranges behind Cloudflare, and nothing otherwise", () => {
    const behindCloudflare = loadConfig({ ...validEnvironment, TRUST_CF_CONNECTING_IP: 'true' });

    expect(behindCloudflare.values.cloudflareIpRanges).toEqual(CLOUDFLARE_IP_RANGES);
    expect(loadConfig(validEnvironment).values.cloudflareIpRanges).toBeUndefined();
  });

  it('lets CLOUDFLARE_IP_RANGES replace the published ranges', () => {
    const { values } = loadConfig({
      ...validEnvironment,
      TRUST_CF_CONNECTING_IP: 'true',
      CLOUDFLARE_IP_RANGES: '127.0.0.1/32, 2400:cb00::/32',
    });

    expect(values.cloudflareIpRanges).toEqual(['127.0.0.1/32', '2400:cb00::/32']);
  });

  it.each([
    ['a hop count as well', { TRUST_PROXY: '1' }, /- TRUST_CF_CONNECTING_IP: needs TRUST_PROXY=0/],
    ['a range that is not a CIDR', { CLOUDFLARE_IP_RANGES: '10.0.0.1' }, /- CLOUDFLARE_IP_RANGES/],
  ])('refuses Cloudflare trust with %s', (_label, overrides, message) => {
    expect(() =>
      loadConfig({ ...validEnvironment, TRUST_CF_CONNECTING_IP: 'true', ...overrides }),
    ).toThrow(message);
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
