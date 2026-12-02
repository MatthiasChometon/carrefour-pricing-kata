import type { Clock } from '../../../shared/domain/clock.type.ts';
import { ReportedRuleNotFoundError } from '../directory/reported-rule-not-found.error.ts';
import { resolvePeriod } from '../period/resolve-period.ts';
import { resolveReference } from '../period/resolve-reference.ts';
import type { RuleReportReader } from '../reading/rule-report-reader.ts';
import type { ReportedRuleDirectory } from '../directory/reported-rule-directory.ts';
import type { RuleUplift } from './rule-uplift.type.ts';
import type { UpliftRequest } from './uplift-request.type.ts';

export class ReportRuleUplift {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly directory: ReportedRuleDirectory,
    private readonly clock: Clock,
  ) {}

  async execute({
    ruleId,
    from,
    to,
    referenceFrom,
    referenceTo,
  }: UpliftRequest): Promise<RuleUplift> {
    const period = resolvePeriod({ from, to }, this.clock());
    const reference = resolveReference(period, { from: referenceFrom, to: referenceTo });
    if (!(await this.directory.ruleExists(ruleId))) {
      throw new ReportedRuleNotFoundError(ruleId);
    }
    const figures = await this.reader.uplift(ruleId, period, reference);
    return { ruleId, period, reference, ...figures };
  }
}
