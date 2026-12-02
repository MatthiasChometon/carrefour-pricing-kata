import { ReportedRuleDirectory } from '../../domain/directory/reported-rule-directory.ts';

/** Knows exactly the rules and segments it was given: a test names those it relies on. */
export class InMemoryReportedRuleDirectory extends ReportedRuleDirectory {
  constructor(
    private readonly known: { ruleIds?: readonly number[]; segmentCodes?: readonly string[] } = {},
  ) {
    super();
  }

  ruleExists(ruleId: number): Promise<boolean> {
    return Promise.resolve(this.known.ruleIds?.includes(ruleId) ?? false);
  }

  segmentExists(segmentCode: string): Promise<boolean> {
    return Promise.resolve(this.known.segmentCodes?.includes(segmentCode) ?? false);
  }
}
