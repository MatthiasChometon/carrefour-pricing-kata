import { afterEach, describe, expect, it, vi } from 'vitest';

import { scratchDatabaseName, testDatabaseName } from './test-database-url.ts';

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

describe('scratchDatabaseName', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('derives from the test database name, so side-by-side runs never share one', () => {
    // Arrange
    vi.stubEnv('TEST_DATABASE_NAME', 'oneprice_test_mine');

    // Act
    const name = scratchDatabaseName('activity');

    // Assert
    expect(name).toBe('oneprice_test_mine_activity');
  });

  it.each(['', 'Activity', 'x; drop', 'a_much_too_long_purpose'])(
    'refuses the purpose %j',
    (purpose) => {
      // Act & Assert
      expect(() => scratchDatabaseName(purpose)).toThrow(/scratch database purpose/);
    },
  );
});
