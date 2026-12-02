import type { PricingRuleKind } from '@/shared/pricing-vocabulary/rule-kind';

export type TargetType = 'product' | 'category';

/** A time window row as typed: weekday number and HH:MM bounds, all text. */
export type WindowValues = { isoWeekday: string; startsAt: string; endsAt: string };

/**
 * Everything the rule form posts, as typed (text): what the schema validates and what the form
 * shows again after a refused attempt. Money is in euros and instants on the Paris clock.
 */
export type RuleFormValues = {
  name: string;
  description: string;
  kind: PricingRuleKind;
  percentageOff: string;
  amountOff: string;
  buyQuantity: string;
  getQuantity: string;
  targetType: TargetType;
  productId: string;
  productLabel: string;
  categoryId: string;
  segmentCode: string;
  validFrom: string;
  validUntil: string;
  priority: string;
  stackable: boolean;
  windows: WindowValues[];
};
