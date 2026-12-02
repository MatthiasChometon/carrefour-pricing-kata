import type { RequestedPeriod } from '../period/requested-period.type.ts';

export type UpliftRequest = RequestedPeriod & {
  ruleId: number;
  /** Both or neither: by default, the period of the same length just before. */
  referenceFrom?: Date | undefined;
  referenceTo?: Date | undefined;
};
