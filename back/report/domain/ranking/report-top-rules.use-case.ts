import type { Clock } from '../../../shared/domain/clock.type.ts';
import { resolvePeriod } from '../period/resolve-period.ts';
import type { RuleReportReader } from '../reading/rule-report-reader.ts';
import { DEFAULT_RANKING_METRIC, DEFAULT_TOP_LIMIT } from './ranking-defaults.constants.ts';
import type { TopRules } from './top-rules.type.ts';
import type { TopRulesRequest } from './top-rules-request.type.ts';

export class ReportTopRules {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly clock: Clock,
  ) {}

  async execute({
    metric = DEFAULT_RANKING_METRIC,
    limit = DEFAULT_TOP_LIMIT,
    from,
    to,
  }: TopRulesRequest): Promise<TopRules> {
    const period = resolvePeriod({ from, to }, this.clock());
    const { top, flop } = await this.reader.ranking({ period, metric, limit });
    return { period, metric, top, flop };
  }
}
