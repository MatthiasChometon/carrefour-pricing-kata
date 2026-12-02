import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { PasswordHasher } from '../../domain/account/password-hasher.ts';
import {
  type ScryptOptions,
  decodeScryptHash,
  deriveScryptKey,
  encodeScryptHash,
  scryptOptions,
} from './scrypt-hash.ts';
import {
  SCRYPT_KEY_LENGTH,
  SCRYPT_PARAMETERS,
  SCRYPT_SALT_LENGTH,
} from './scrypt-parameters.constants.ts';

const DEFAULT_OPTIONS: ScryptOptions = scryptOptions(
  SCRYPT_PARAMETERS.cost,
  SCRYPT_PARAMETERS.blockSize,
  SCRYPT_PARAMETERS.parallelization,
);

/** `hash` is not part of the port: only the seed script and the test builders create hashes. */
export class ScryptPasswordHasher extends PasswordHasher {
  /** Hash of random bytes no typed password can match, computed once at startup. */
  readonly decoyHash = encodeScryptHash({
    options: DEFAULT_OPTIONS,
    salt: randomBytes(SCRYPT_SALT_LENGTH),
    key: scryptSync(
      randomBytes(32),
      randomBytes(SCRYPT_SALT_LENGTH),
      SCRYPT_KEY_LENGTH,
      DEFAULT_OPTIONS,
    ),
  });

  async hash(password: string): Promise<string> {
    const salt = randomBytes(SCRYPT_SALT_LENGTH);
    const key = await deriveScryptKey(
      normalise(password),
      salt,
      SCRYPT_KEY_LENGTH,
      DEFAULT_OPTIONS,
    );
    return encodeScryptHash({ options: DEFAULT_OPTIONS, salt, key });
  }

  async verify(password: string, hash: string): Promise<boolean> {
    const stored = decodeScryptHash(hash);
    if (stored === undefined) {
      return false;
    }
    try {
      const key = await deriveScryptKey(
        normalise(password),
        stored.salt,
        stored.key.length,
        stored.options,
      );
      return timingSafeEqual(key, stored.key);
    } catch {
      return false;
    }
  }
}

/** The same password typed on two keyboards may differ in Unicode form. */
const normalise = (password: string): string => password.normalize('NFKC');
