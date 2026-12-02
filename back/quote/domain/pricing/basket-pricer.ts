import type { QuotableProduct } from '../candidates/quotable-product.type.ts';
import { BasketLine } from '../discount/basket-line.ts';
import { Money } from '../money/money.ts';
import type { BasketItem } from './basket-item.type.ts';
import type { PricedBasket } from './priced-basket.type.ts';
import type { QuoteLine } from './quote-line.type.ts';
import type { RuleConflictResolver } from './rule-conflict-resolver.ts';

/**
 * Prices a basket line by line with the rules the conflict resolution keeps, then sums the lines,
 * so that the basket totals always add up. A stateless domain service.
 */
export class BasketPricer {
  constructor(private readonly resolver: RuleConflictResolver) {}

  price(items: readonly BasketItem[]): PricedBasket {
    const lines = items.map(({ product, quantity }) => this.priceLine(product, quantity));
    return {
      lines,
      baseTotal: Money.sum(lines.map((line) => line.baseTotal)),
      discount: Money.sum(lines.map((line) => line.discount)),
      total: Money.sum(lines.map((line) => line.total)),
    };
  }

  private priceLine(product: QuotableProduct, quantity: number): QuoteLine {
    const line = new BasketLine(product.unitPrice, quantity);
    const appliedRules = this.resolver.resolve(line, product.candidates);
    const discount = Money.sum(appliedRules.map((rule) => rule.discount));
    return {
      productId: product.id,
      label: product.label,
      quantity,
      unitPrice: product.unitPrice,
      baseTotal: line.baseTotal,
      discount,
      total: line.baseTotal.minus(discount),
      appliedRules,
    };
  }
}
