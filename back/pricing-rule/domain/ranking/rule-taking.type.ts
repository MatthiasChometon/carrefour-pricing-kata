import type { RankedRule } from './ranked-rule.type.ts';

/** A rule the conflict resolution applies to a line, with the cents it takes off. */
export type RuleTaking<R extends RankedRule> = {
  readonly rule: R;
  readonly amountOffCents: number;
};

/** What `rule` takes off the line when `amountLeftCents` is still to pay, never more. */
export type AmountTaken<R extends RankedRule> = (rule: R, amountLeftCents: number) => number;
