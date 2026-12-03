import type { RuleReach } from '../../domain/shadowing/scene/rule-reach.type.ts';
import type { ShadowingScene } from '../../domain/shadowing/scene/shadowing-scene.type.ts';
import { integer } from '../../../shared/infrastructure/database/rows/parse-column.ts';
import { toPricingRule } from '../rows/to-pricing-rule.ts';
import type { ShadowingSceneRow } from './shadowing-scene-row.type.ts';

/** Rows to scene: the row of `ruleId` is the subject, the others its candidates. */
export const toShadowingScene = (
  ruleId: number,
  rows: readonly ShadowingSceneRow[],
): ShadowingScene | undefined => {
  const reaches = rows.map(toRuleReach);
  const subject = reaches.find(({ rule }) => rule.id === ruleId);
  return subject === undefined
    ? undefined
    : { subject, candidates: reaches.filter((reach) => reach !== subject) };
};

const toRuleReach = (row: ShadowingSceneRow): RuleReach => ({
  rule: toPricingRule(row),
  categoryId: integer(row.reached_category_id, 'reached_category_id'),
  cheapestPriceCents:
    row.cheapest_price_cents === null
      ? undefined
      : integer(row.cheapest_price_cents, 'cheapest_price_cents'),
});
