/**
 * The kinds of discount a quote applies: the single vocabulary of the applied rules, shared by the
 * domain, the row mapper and the API documentation. It mirrors `PricingRuleKind` on purpose, since
 * a domain never imports another slice (ADR 0004).
 */
export const QUOTE_DISCOUNT_KINDS = ['percentage', 'fixed_amount', 'buy_x_get_y'] as const;

export type QuoteDiscountKind = (typeof QUOTE_DISCOUNT_KINDS)[number];
