/** What siteverify says about a token it accepted. */
export type SolvedChallenge = {
  readonly hostname: string | undefined;
  readonly action: string | undefined;
  /** Cloudflare's dummy secrets answer without an action; production refuses those secrets. */
  readonly fromTestingKey: boolean;
};
