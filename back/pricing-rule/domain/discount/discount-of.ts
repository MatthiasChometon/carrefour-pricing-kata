import { BuyXGetYDiscount } from './buy-x-get-y-discount.ts';
import type { Discount } from './discount.ts';
import type { DiscountValue } from './discount-value.type.ts';
import { FixedAmountDiscount } from './fixed-amount-discount.ts';
import { PercentageDiscount } from './percentage-discount.ts';
import type { PricingRuleKind } from './pricing-rule-kind.ts';

type DiscountFactory<K extends PricingRuleKind> = (
  value: Extract<DiscountValue, { kind: K }>,
) => Discount;

type DiscountFactories = { readonly [K in PricingRuleKind]: DiscountFactory<K> };

/** The one place that knows which class stands for which kind. */
const CHECKED: DiscountFactories = {
  percentage: ({ percentageOff }) => PercentageDiscount.of(percentageOff),
  fixed_amount: ({ amountOffCents }) => FixedAmountDiscount.of(amountOffCents),
  buy_x_get_y: ({ buyQuantity, getQuantity }) => BuyXGetYDiscount.of(buyQuantity, getQuantity),
};

const RESTORED: DiscountFactories = {
  percentage: ({ percentageOff }) => PercentageDiscount.restore(percentageOff),
  fixed_amount: ({ amountOffCents }) => FixedAmountDiscount.restore(amountOffCents),
  buy_x_get_y: ({ buyQuantity, getQuantity }) => BuyXGetYDiscount.restore(buyQuantity, getQuantity),
};

const build = (factories: DiscountFactories, value: DiscountValue): Discount =>
  (factories[value.kind] as DiscountFactory<PricingRuleKind>)(value);

/** A discount from client data: throws `InvalidPricingRuleError` when a value breaks its kind. */
export const discountOf = (value: DiscountValue): Discount => build(CHECKED, value);

/** A discount read from storage, not checked again (the table constraints hold the rules). */
export const restoreDiscount = (value: DiscountValue): Discount => build(RESTORED, value);
