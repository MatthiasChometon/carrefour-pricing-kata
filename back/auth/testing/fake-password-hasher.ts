import { PasswordHasher } from '../domain/account/password-hasher.ts';

/** Readable fake: the hash of `secret` is `hashed:secret`. Records every verification. */
export class FakePasswordHasher extends PasswordHasher {
  readonly decoyHash = 'hashed:decoy';
  readonly verifiedHashes: string[] = [];

  hash(password: string): Promise<string> {
    return Promise.resolve(`hashed:${password}`);
  }

  verify(password: string, hash: string): Promise<boolean> {
    this.verifiedHashes.push(hash);
    return Promise.resolve(hash === `hashed:${password}`);
  }
}
