/**
 * What a rule takes off, as plain data (requests, snapshots, rows): one shape per kind, so the
 * fields of the other kinds cannot exist. The behaviour lives in the `Discount` classes.
 */
export type PercentageDiscountValue = { kind: 'percentage'; percentageOff: number };

export type FixedAmountDiscountValue = { kind: 'fixed_amount'; amountOffCents: number };

export type BuyXGetYDiscountValue = {
  kind: 'buy_x_get_y';
  buyQuantity: number;
  getQuantity: number;
};

export type DiscountValue =
  PercentageDiscountValue | FixedAmountDiscountValue | BuyXGetYDiscountValue;
