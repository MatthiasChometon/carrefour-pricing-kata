import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import type { ApiResult } from '@/shared/api/api-result';
import type { PricingRuleDetail } from '../data/pricing-rule.type';
import { loadRule } from '../data/rule-data';
import { parseRuleId } from '../data/rule-id';

/**
 * The rule of a route segment; a segment that is no id, or a rule that does not exist, is a 404.
 * Cached per request: the page and its metadata read the rule once.
 */
export const loadRuleOrNotFound = cache(
  async (segment: string): Promise<ApiResult<PricingRuleDetail>> => {
    const id = parseRuleId(segment);
    if (id === undefined) {
      notFound();
    }
    const result = await loadRule(id);
    if (!result.ok && result.problem.status === 404) {
      notFound();
    }
    return result;
  },
);
