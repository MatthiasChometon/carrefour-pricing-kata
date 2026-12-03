import type { PricingRuleKind } from '../../domain/discount/pricing-rule-kind.ts';
import type { RuleShadowing } from '../../domain/shadowing/rule-shadowing.type.ts';
import type { PricingRuleStatus } from '../../domain/status/pricing-rule-status.ts';
import type { TimeWindowValue } from '../../domain/scope/time-window-value.type.ts';

type CommonFields = {
  id: number;
  name: string;
  description: string | null;
  productId: number | null;
  categoryId: number | null;
  segmentCode: string | null;
  validFrom: string;
  validUntil: string | null;
  priority: number;
  stackable: boolean;
  status: PricingRuleStatus;
  version: number;
  timeWindows: TimeWindowValue[];
  createdAt: string;
  updatedAt: string;
};

type DiscountFields =
  | { kind: Extract<PricingRuleKind, 'percentage'>; percentageOff: number }
  | { kind: Extract<PricingRuleKind, 'fixed_amount'>; amountOffCents: number }
  | { kind: Extract<PricingRuleKind, 'buy_x_get_y'>; buyQuantity: number; getQuantity: number };

/** A rule as the API shows it: flat, `kind` plus the fields of that kind only. */
export type PricingRuleResponse = CommonFields & DiscountFields;

/** One rule with the active rules that can keep it off a line (ADR 0028). */
export type PricingRuleDetailResponse = PricingRuleResponse & { shadowing: RuleShadowing };

export type PricingRulePageResponse = {
  items: PricingRuleResponse[];
  page: number;
  pageSize: number;
  total: number;
};
