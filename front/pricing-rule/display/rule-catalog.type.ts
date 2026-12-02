import type { Category, CustomerSegment } from '@/shared/catalog/catalog.type';

/** What turns the ids of a rule into names: segments, categories and the labels of its products. */
export type RuleCatalog = {
  segments: readonly CustomerSegment[];
  categories: readonly Category[];
  productLabels: Readonly<Record<number, string>>;
};
