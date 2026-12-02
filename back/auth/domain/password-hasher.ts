export abstract class PasswordHasher {
  /** Verified when the e-mail is unknown, so that it costs the same time as a wrong password. */
  abstract readonly decoyHash: string;

  /** Constant-time comparison; a malformed hash is a mismatch, never an exception. */
  abstract verify(password: string, hash: string): Promise<boolean>;
}
