import type { Clock } from '../../shared/domain/clock.type.ts';
import { ReportedRuleNotFoundError } from './reported-rule-not-found.error.ts';
import { resolvePeriod } from './resolve-period.ts';
import { resolveReference } from './resolve-reference.ts';
import type { RuleReportReader } from './rule-report-reader.ts';
import type { RuleUplift } from './rule-uplift.type.ts';
import { upliftRate } from './uplift-rate.ts';
import type { UpliftRequest } from './uplift-request.type.ts';

export class ReportRuleUplift {
  constructor(
    private readonly reader: RuleReportReader,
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
    if (!(await this.reader.ruleExists(ruleId))) {
      throw new ReportedRuleNotFoundError(ruleId);
    }
    const revenue = await this.reader.targetedRevenue(ruleId, period, reference);
    return { ruleId, period, reference, ...revenue, upliftRate: upliftRate(revenue) };
  }
}
