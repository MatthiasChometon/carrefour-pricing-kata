import { scrypt } from 'node:crypto';
import { SCRYPT_LIMITS } from './scrypt-parameters.constants.ts';

export type ScryptOptions = { N: number; r: number; p: number; maxmem: number };

export type ScryptHash = { options: ScryptOptions; salt: Buffer; key: Buffer };

const SEPARATOR = '$';
const HASH_FORMAT = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/;

export const scryptOptions = (
  cost: number,
  blockSize: number,
  parallelization: number,
): ScryptOptions => ({
  N: cost,
  r: blockSize,
  p: parallelization,
  maxmem: 256 * cost * blockSize,
});

/** Encoded as `scrypt$N$r$p$<salt base64>$<key base64>`: the cost travels with the hash. */
export const encodeScryptHash = ({ options, salt, key }: ScryptHash): string =>
  ['scrypt', options.N, options.r, options.p, salt.toString('base64'), key.toString('base64')].join(
    SEPARATOR,
  );

const isPowerOfTwo = (value: number): boolean => value > 1 && (value & (value - 1)) === 0;

const isWithin = (value: number, min: number, max: number): boolean =>
  Number.isSafeInteger(value) && value >= min && value <= max;

const hasSafeCost = ({ N, r, p }: ScryptOptions): boolean =>
  isPowerOfTwo(N) &&
  N <= SCRYPT_LIMITS.maxCost &&
  isWithin(r, 1, SCRYPT_LIMITS.maxBlockSize) &&
  isWithin(p, 1, SCRYPT_LIMITS.maxParallelization) &&
  128 * N * r <= SCRYPT_LIMITS.maxMemoryBytes;

const hasSafeLengths = ({ salt, key }: ScryptHash): boolean =>
  isWithin(salt.length, SCRYPT_LIMITS.minSaltLength, SCRYPT_LIMITS.maxSaltLength) &&
  isWithin(key.length, SCRYPT_LIMITS.minKeyLength, SCRYPT_LIMITS.maxKeyLength);

/** Any malformed or out-of-bounds hash decodes to `undefined`: a mismatch, never a crash. */
export const decodeScryptHash = (hash: string): ScryptHash | undefined => {
  const match = HASH_FORMAT.exec(hash);
  if (match === null) {
    return undefined;
  }
  const [cost, blockSize, parallelization, salt, key] = match.slice(1).map(String);
  const decoded: ScryptHash = {
    options: scryptOptions(Number(cost), Number(blockSize), Number(parallelization)),
    salt: Buffer.from(String(salt), 'base64'),
    key: Buffer.from(String(key), 'base64'),
  };
  return hasSafeCost(decoded.options) && hasSafeLengths(decoded) ? decoded : undefined;
};

export const deriveScryptKey = (
  password: string | Buffer,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => {
      if (error === null) {
        resolve(key);
      } else {
        reject(error);
      }
    });
  });
