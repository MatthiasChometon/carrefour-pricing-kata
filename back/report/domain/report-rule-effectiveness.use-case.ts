import type { Clock } from '../../shared/domain/clock.type.ts';
import type { EffectivenessPage } from './effectiveness-page.type.ts';
import type { EffectivenessRequest } from './effectiveness-request.type.ts';
import { resolvePeriod } from './resolve-period.ts';
import type { RuleReportReader } from './rule-report-reader.ts';

export class ReportRuleEffectiveness {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly clock: Clock,
  ) {}

  async execute({ from, to, ...query }: EffectivenessRequest): Promise<EffectivenessPage> {
    const period = resolvePeriod({ from, to }, this.clock());
    const { items, total } = await this.reader.effectiveness({ ...query, period });
    return { period, items, page: query.page, pageSize: query.pageSize, total };
  }
}
