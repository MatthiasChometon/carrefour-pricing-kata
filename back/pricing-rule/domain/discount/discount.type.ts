/** What a rule takes off, one shape per kind: the fields of the other kinds cannot exist. */
export type PercentageDiscount = { kind: 'percentage'; percentageOff: number };

export type FixedAmountDiscount = { kind: 'fixed_amount'; amountOffCents: number };

export type BuyXGetYDiscount = { kind: 'buy_x_get_y'; buyQuantity: number; getQuantity: number };

export type Discount = PercentageDiscount | FixedAmountDiscount | BuyXGetYDiscount;
