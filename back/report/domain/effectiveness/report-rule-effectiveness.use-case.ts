import type { Clock } from '../../../shared/domain/clock.type.ts';
import { UnknownSegmentError } from '../directory/unknown-segment.error.ts';
import {
  DEFAULT_ORDER,
  DEFAULT_PAGE_SIZE,
  DEFAULT_SORT,
  FIRST_PAGE,
} from './ordering/effectiveness-paging.constants.ts';
import type { EffectivenessPage } from './effectiveness-page.type.ts';
import type { EffectivenessRequest } from './effectiveness-request.type.ts';
import { resolvePeriod } from '../period/resolve-period.ts';
import type { RuleReportReader } from '../reading/rule-report-reader.ts';
import type { ReportedRuleDirectory } from '../directory/reported-rule-directory.ts';

export class ReportRuleEffectiveness {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly directory: ReportedRuleDirectory,
    private readonly clock: Clock,
  ) {}

  /** An unknown segment is refused like POST /quotes does, rather than reported as all zeros. */
  async execute({
    from,
    to,
    sort = DEFAULT_SORT,
    order = DEFAULT_ORDER,
    page = FIRST_PAGE,
    pageSize = DEFAULT_PAGE_SIZE,
    ...filters
  }: EffectivenessRequest): Promise<EffectivenessPage> {
    const period = resolvePeriod({ from, to }, this.clock());
    await this.checkSegment(filters.segmentCode);
    const { items, total } = await this.reader.effectiveness({
      ...filters,
      period,
      sort,
      order,
      page,
      pageSize,
    });
    return { period, items, page, pageSize, total };
  }

  private async checkSegment(segmentCode: string | undefined): Promise<void> {
    if (segmentCode !== undefined && !(await this.directory.segmentExists(segmentCode))) {
      throw new UnknownSegmentError(segmentCode);
    }
  }
}
