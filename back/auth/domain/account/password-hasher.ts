export abstract class PasswordHasher {
  /** Verified when the e-mail is unknown, so that it costs the same time as a wrong password. */
  abstract readonly decoyHash: string;

  /** A new salted hash of `password`, in the format `verify` reads. */
  abstract hash(password: string): Promise<string>;

  /** Constant-time comparison; a malformed hash is a mismatch, never an exception. */
  abstract verify(password: string, hash: string): Promise<boolean>;
}
