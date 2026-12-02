import { afterEach, describe, expect, it, vi } from 'vitest';

import { testDatabaseName } from './test-database-url.ts';

describe('testDatabaseName', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to oneprice_test', () => {
    // Arrange
    vi.stubEnv('TEST_DATABASE_NAME', undefined);

    // Act
    const name = testDatabaseName();

    // Assert
    expect(name).toBe('oneprice_test');
  });

  it.each(['oneprice_test_l8', 'test_run', 'oneprice_test'])('accepts %s', (name) => {
    // Arrange
    vi.stubEnv('TEST_DATABASE_NAME', name);

    // Act & Assert
    expect(testDatabaseName()).toBe(name);
  });

  it.each(['oneprice', 'oneprice_latest', 'Oneprice_test', 'x; drop'])('refuses %s', (name) => {
    // Arrange
    vi.stubEnv('TEST_DATABASE_NAME', name);

    // Act & Assert
    expect(() => testDatabaseName()).toThrow(/TEST_DATABASE_NAME/);
  });
});
