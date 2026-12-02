import 'server-only';
import { notFound } from 'next/navigation';
import type { ApiResult } from '@/shared/api/api-result';
import type { PricingRule } from '../pricing-rule.type';
import { loadRule } from '../rule-data';
import { parseRuleId } from '../rule-id';

/** The rule of a route segment; a segment that is no id, or a rule that does not exist, is a 404. */
export const loadRuleOrNotFound = async (segment: string): Promise<ApiResult<PricingRule>> => {
  const id = parseRuleId(segment);
  if (id === undefined) {
    notFound();
  }
  const result = await loadRule(id);
  if (!result.ok && result.problem.status === 404) {
    notFound();
  }
  return result;
};
