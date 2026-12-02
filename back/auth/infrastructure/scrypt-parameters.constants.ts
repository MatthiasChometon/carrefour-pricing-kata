/**
 * scrypt cost for interactive logins (N = 2^14, r = 8, p = 1: 16 MiB, tens of milliseconds).
 * The parameters are stored in every hash, so they can be raised later without a migration.
 */
export const SCRYPT_PARAMETERS = { cost: 16_384, blockSize: 8, parallelization: 1 } as const;

export const SCRYPT_KEY_LENGTH = 64;

export const SCRYPT_SALT_LENGTH = 16;

/**
 * Bounds a stored hash must respect before it is used: a corrupted or hostile row (N = 2^30) must
 * not make one login allocate gigabytes. 64 MiB is four times today's cost.
 */
export const SCRYPT_LIMITS = {
  maxCost: 2 ** 17,
  maxBlockSize: 32,
  maxParallelization: 16,
  maxMemoryBytes: 64 * 1024 * 1024,
  minKeyLength: 16,
  maxKeyLength: 128,
  minSaltLength: 8,
  maxSaltLength: 64,
} as const;
