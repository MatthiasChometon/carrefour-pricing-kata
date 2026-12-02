/** What the visitor sent to prove it is a human, and where it came from. */
export type CaptchaChallenge = {
  readonly token: string;
  /** Resolved client IP, sent to the provider as an extra signal; unknown in some setups. */
  readonly remoteIp: string | undefined;
};
