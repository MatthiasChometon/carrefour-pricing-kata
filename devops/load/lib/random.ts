/** Seeded catalogue bounds (back/db/seed): 2,160 products in 12 categories, 3 segments. */
export const PRODUCT_COUNT = 2_160;
export const CATEGORY_COUNT = 12;
export const SEGMENTS = ['standard', 'loyalty', 'pass'] as const;

export const integerBetween = (min: number, max: number): number =>
  min + Math.floor(Math.random() * (max - min + 1));

export const pick = <T>(values: readonly T[]): T => {
  if (values.length === 0) {
    throw new Error('cannot pick from an empty list');
  }
  return values[integerBetween(0, values.length - 1)] as T;
};

export const productId = (): number => integerBetween(1, PRODUCT_COUNT);

export const categoryId = (): number => integerBetween(1, CATEGORY_COUNT);

/** `count` distinct product ids: a basket never repeats a product (the API refuses it). */
export const distinctProductIds = (count: number): number[] => {
  const ids = new Set<number>();
  while (ids.size < count) {
    ids.add(productId());
  }
  return [...ids];
};
