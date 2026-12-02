import { scrypt } from 'node:crypto';
import type { ScryptOptions } from './scrypt-options.ts';

/** Node's callback scrypt as a promise: the key derivation runs off the event loop. */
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
