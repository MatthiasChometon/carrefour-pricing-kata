import { useState } from 'react';
import type { Product } from '@/shared/catalog/catalog.type';
import type { BasketLine } from './basket-lines';

export type Basket = {
  lines: BasketLine[];
  /** Adds a product, or one more of it when it is already in the basket. */
  add: (product: Product) => void;
  changeQuantity: (productId: number, quantity: string) => void;
  remove: (productId: number) => void;
};

/**
 * The basket lines, controlled: React resets the uncontrolled fields of a form after its action
 * has run, and the basket must survive a simulation.
 */
export const useBasket = (): Basket => {
  const [lines, setLines] = useState<BasketLine[]>([]);
  return {
    lines,
    add: (product) => {
      setLines((current) =>
        current.some((line) => line.productId === product.id)
          ? current.map((line) =>
              line.productId === product.id
                ? { ...line, quantity: String((Number(line.quantity) || 0) + 1) }
                : line,
            )
          : [
              ...current,
              {
                productId: product.id,
                label: product.label,
                unitPriceCents: product.basePriceCents,
                quantity: '1',
              },
            ],
      );
    },
    changeQuantity: (productId, quantity) => {
      setLines((current) =>
        current.map((line) => (line.productId === productId ? { ...line, quantity } : line)),
      );
    },
    remove: (productId) => {
      setLines((current) => current.filter((line) => line.productId !== productId));
    },
  };
};
