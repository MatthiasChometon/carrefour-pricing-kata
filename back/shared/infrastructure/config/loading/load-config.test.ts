import { describe, expect, it } from 'vitest';
import { CLOUDFLARE_IP_RANGES } from '../defaults/cloudflare-ip-ranges.constants.ts';
import { InvalidConfigError } from './invalid-config.error.ts';
import { loadConfig } from './load-config.ts';

const validEnvironment = {
  DATABASE_URL: 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice',
  JWT_SECRET: 'a'.repeat(32),
  TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
};

/** Not one of Cloudflare's public test secrets, which production refuses. */
const REAL_LOOKING_SECRET = '0x4AAAAAAA-real-looking-secret';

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
      trustedProxyRanges: [],
      cloudflareIpRanges: undefined,
      jwt: { secret: validEnvironment.JWT_SECRET, ttlSeconds: 900 },
      corsOrigins: ['http://localhost:3000'],
      logLevel: 'info',
      swaggerEnabled: true,
      rateLimitPerMinute: 100,
      bigQueryExport: null,
      captcha: {
        enabled: true,
        secretKey: validEnvironment.TURNSTILE_SECRET_KEY,
        expectedHostnames: [],
      },
      sentry: { enabled: false },
    });
  });

  it('enables the BigQuery export with a project and a dataset', () => {
    const { values } = loadConfig({
      ...validEnvironment,
      BIGQUERY_PROJECT_ID: 'oneprice-data',
      BIGQUERY_DATASET: 'pricing_reports',
    });

    expect(values.bigQueryExport).toEqual({
      projectId: 'oneprice-data',
      datasetId: 'pricing_reports',
      tableId: 'rule_daily_stats',
      location: 'EU',
    });
  });

  it.each([
    [{ BIGQUERY_PROJECT_ID: 'oneprice-data' }, /BIGQUERY_DATASET: .*set both, or neither/],
    [{ BIGQUERY_DATASET: 'pricing_reports' }, /BIGQUERY_DATASET: .*set both, or neither/],
    [
      { BIGQUERY_PROJECT_ID: 'oneprice-data', BIGQUERY_DATASET: 'reports', BIGQUERY_TABLE: 't$1' },
      /BIGQUERY_TABLE/,
    ],
    [{ GOOGLE_APPLICATION_CREDENTIALS: '/nowhere/key.json' }, /GOOGLE_APPLICATION_CREDENTIALS/],
  ])('refuses an incomplete or invalid BigQuery setting (%o)', (overrides, message) => {
    expect(() => loadConfig({ ...validEnvironment, ...overrides })).toThrow(message);
  });

  it('freezes the configuration', () => {
    expect(Object.isFrozen(loadConfig(validEnvironment).values)).toBe(true);
  });

  it.each([
    [{ NODE_ENV: 'production', TURNSTILE_SECRET_KEY: REAL_LOOKING_SECRET }, false],
    [
      {
        NODE_ENV: 'production',
        TURNSTILE_SECRET_KEY: REAL_LOOKING_SECRET,
        SWAGGER_ENABLED: 'true',
      },
      true,
    ],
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

  it("reads the BFF's proxy ranges, which replace the hop count", () => {
    const { values } = loadConfig({
      ...validEnvironment,
      TRUSTED_PROXY_RANGES: '10.0.0.0/24, fd00::/64',
    });

    expect(values.trustedProxyRanges).toEqual(['10.0.0.0/24', 'fd00::/64']);
    expect(() =>
      loadConfig({ ...validEnvironment, TRUSTED_PROXY_RANGES: '10.0.0.0/24', TRUST_PROXY: '1' }),
    ).toThrow(/- TRUSTED_PROXY_RANGES: needs TRUST_PROXY=0/);
    expect(() => loadConfig({ ...validEnvironment, TRUSTED_PROXY_RANGES: '0.0.0.0/0' })).toThrow(
      /- TRUSTED_PROXY_RANGES/,
    );
  });

  it('requires a Turnstile secret unless the captcha is explicitly turned off', () => {
    const withoutSecret = { ...validEnvironment, TURNSTILE_SECRET_KEY: '' };

    expect(() => loadConfig(withoutSecret)).toThrow(
      /- TURNSTILE_SECRET_KEY: is required while TURNSTILE_ENABLED is true/,
    );
    expect(loadConfig({ ...withoutSecret, TURNSTILE_ENABLED: 'false' }).values.captcha).toEqual({
      enabled: false,
    });
  });

  it('reads the host names the Turnstile widget may be solved on', () => {
    const { values } = loadConfig({
      ...validEnvironment,
      TURNSTILE_EXPECTED_HOSTNAMES: 'oneprice.example.com, www.oneprice.example.com',
    });

    expect(values.captcha).toMatchObject({
      expectedHostnames: ['oneprice.example.com', 'www.oneprice.example.com'],
    });
    expect(() =>
      loadConfig({
        ...validEnvironment,
        TURNSTILE_EXPECTED_HOSTNAMES: 'https://oneprice.example.com',
      }),
    ).toThrow(/- TURNSTILE_EXPECTED_HOSTNAMES/);
  });

  describe('in production', () => {
    const production = {
      ...validEnvironment,
      NODE_ENV: 'production',
      TURNSTILE_SECRET_KEY: REAL_LOOKING_SECRET,
    };

    it('accepts a real Turnstile secret', () => {
      expect(loadConfig(production).values.captcha).toMatchObject({ enabled: true });
    });

    it('refuses to turn the captcha off', () => {
      expect(() => loadConfig({ ...production, TURNSTILE_ENABLED: 'false' })).toThrow(
        /- TURNSTILE_ENABLED: cannot be false in production/,
      );
    });

    it.each([
      '1x0000000000000000000000000000000AA',
      '2x0000000000000000000000000000000AA',
      '3x0000000000000000000000000000000AA',
    ])("refuses Cloudflare's public test secret %s", (secret) => {
      expect(() => loadConfig({ ...production, TURNSTILE_SECRET_KEY: secret })).toThrow(
        /- TURNSTILE_SECRET_KEY: cannot be one of Cloudflare's public test secrets in production/,
      );
    });
  });

  it('turns Sentry on with a DSN, a low default sample rate and NODE_ENV as environment', () => {
    const { sentry } = loadConfig({
      ...validEnvironment,
      NODE_ENV: 'production',
      TURNSTILE_SECRET_KEY: REAL_LOOKING_SECRET,
      SENTRY_DSN: 'https://public@o0.ingest.sentry.io/1',
      SENTRY_RELEASE: 'oneprice@1.2.3',
      SENTRY_ENVIRONMENT: '',
      SENTRY_TRACES_SAMPLE_RATE: '',
    }).values;

    expect(sentry).toEqual({
      enabled: true,
      dsn: 'https://public@o0.ingest.sentry.io/1',
      environment: 'production',
      release: 'oneprice@1.2.3',
      tracesSampleRate: 0.1,
    });
  });

  it('keeps Sentry off on an empty DSN and refuses a DSN that is not a URL', () => {
    expect(loadConfig({ ...validEnvironment, SENTRY_DSN: '' }).values.sentry).toEqual({
      enabled: false,
    });
    expect(() => loadConfig({ ...validEnvironment, SENTRY_DSN: 'not a dsn' })).toThrow(
      /- SENTRY_DSN: /,
    );
    expect(() => loadConfig({ ...validEnvironment, SENTRY_TRACES_SAMPLE_RATE: '2' })).toThrow(
      /- SENTRY_TRACES_SAMPLE_RATE: /,
    );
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
