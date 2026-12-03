/** What the conflict resolution of a line (ADR 0013) reads of a rule, besides its amount. */
export type RankedRule = {
  readonly id: number;
  readonly priority: number;
  readonly stackable: boolean;
};
