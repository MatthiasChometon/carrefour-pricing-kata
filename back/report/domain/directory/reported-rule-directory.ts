/**
 * What the reports may be asked about: the pricing rules and the customer segments, as their
 * owners recorded them. Lets a use case refuse an unknown one rather than report it as all zeros.
 */
export abstract class ReportedRuleDirectory {
  abstract ruleExists(ruleId: number): Promise<boolean>;

  abstract segmentExists(segmentCode: string): Promise<boolean>;
}
