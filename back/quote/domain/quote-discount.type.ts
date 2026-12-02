/**
 * What a candidate rule takes off, as the price engine needs it. A percentage is carried in
 * basis points (33.33 % = 3333) so that every computation stays in integers.
 *
 * This read model duplicates the shape of `pricing-rule/domain/discount/discount.type.ts` on purpose: the
 * quote slice only reads rules, needs a different unit for percentages, and a domain never
 * imports another slice (ADR 0004).
 */
export type PercentageDiscount = { kind: 'percentage'; basisPoints: number };

export type FixedAmountDiscount = { kind: 'fixed_amount'; amountOffCents: number };

export type BuyXGetYDiscount = { kind: 'buy_x_get_y'; buyQuantity: number; getQuantity: number };

export type QuoteDiscount = PercentageDiscount | FixedAmountDiscount | BuyXGetYDiscount;

export type QuoteDiscountKind = QuoteDiscount['kind'];
