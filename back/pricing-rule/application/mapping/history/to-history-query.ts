import type { RuleHistoryQueryInput } from '../../../domain/history/rule-history-query.type.ts';
import type { RuleHistoryQueryDto } from '../../dto/history/rule-history-query.dto.ts';

/** Paging left out gets the domain defaults, like the rule list. */
export const toHistoryQuery = (
  ruleId: number,
  dto: RuleHistoryQueryDto,
): RuleHistoryQueryInput => ({
  ruleId,
  ...(dto.page !== undefined && { page: dto.page }),
  ...(dto.pageSize !== undefined && { pageSize: dto.pageSize }),
});
