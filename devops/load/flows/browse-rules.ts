import { bodyOf, get } from '../lib/api-client.ts';
import { expectStatus } from '../lib/expect-status.ts';
import { categoryId, pick, SEGMENTS } from '../lib/random.ts';
import { SEEDED_RULE_ID } from '../seed/seeded-rule.constants.ts';

type RulePage = { readonly items: readonly { readonly id: number }[] };

/** The rules screen: a filtered list, then one rule opened from it (a seeded one if it is empty). */
export const browseRules = (token: string): void => {
  const filters = pick([
    { status: 'active' },
    { status: 'draft', page: 1, pageSize: 20 },
    { kind: 'percentage', segmentCode: pick(SEGMENTS) },
    { categoryId: categoryId(), status: 'active' },
    { activeAt: new Date().toISOString(), pageSize: 50 },
  ]);
  const list = get('/pricing-rules', { name: 'rules_list', kind: 'read', token }, filters);
  if (!expectStatus(list, 200, 'rule list')) {
    return;
  }
  const ruleId = bodyOf<RulePage>(list).items[0]?.id ?? SEEDED_RULE_ID;
  const rule = get(`/pricing-rules/${ruleId}`, { name: 'rule_get', kind: 'read', token });
  expectStatus(rule, 200, 'rule detail');
};
