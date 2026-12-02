import type { QuotableProduct } from '../candidates/quotable-product.type.ts';
import type { QuoteLine } from '../quote-line.type.ts';
import { resolveAppliedRules } from './resolve-applied-rules.ts';

/** Prices `quantity` units of `product` with the rules conflict resolution keeps. */
export const priceLine = (product: QuotableProduct, quantity: number): QuoteLine => {
  const line = { unitPriceCents: product.unitPriceCents, quantity };
  const baseTotalCents = product.unitPriceCents * quantity;
  const appliedRules = resolveAppliedRules(line, product.candidates);
  const discountCents = appliedRules.reduce((sum, rule) => sum + rule.discountCents, 0);
  return {
    productId: product.id,
    label: product.label,
    quantity,
    unitPriceCents: product.unitPriceCents,
    baseTotalCents,
    discountCents,
    totalCents: baseTotalCents - discountCents,
    appliedRules,
  };
};
