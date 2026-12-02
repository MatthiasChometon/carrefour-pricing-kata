import type { Clock } from '../../shared/domain/clock.type.ts';
import type { EffectivenessQuery } from './effectiveness-query.type.ts';
import type { SortOrder } from './effectiveness-sort.ts';
import { resolvePeriod } from './resolve-period.ts';
import type { RuleEffectiveness } from './rule-effectiveness.type.ts';
import type { RuleReportReader } from './rule-report-reader.ts';
import type { TopRules } from './top-rules.type.ts';
import type { TopRulesRequest } from './top-rules-request.type.ts';

export class ReportTopRules {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly clock: Clock,
  ) {}

  async execute({ metric, limit, from, to }: TopRulesRequest): Promise<TopRules> {
    const period = resolvePeriod({ from, to }, this.clock());
    const ranked = (order: SortOrder): Promise<RuleEffectiveness[]> =>
      this.rank({ period, sort: metric, order, page: 1, pageSize: limit });
    const [top, flop] = await Promise.all([ranked('desc'), ranked('asc')]);
    return { period, metric, top, flop };
  }

  private async rank(query: EffectivenessQuery): Promise<RuleEffectiveness[]> {
    return (await this.reader.effectiveness(query)).items;
  }
}
