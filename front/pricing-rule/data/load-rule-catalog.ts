import 'server-only';
import { loadCategories, loadProducts, loadSegments } from '@/shared/catalog/catalog-data';
import type { RuleCatalog } from '../display/rule-catalog.type';
import type { PricingRule } from './pricing-rule.type';

/**
 * The names behind the ids of these rules. The catalogue only labels: when it fails, the rules
 * still show, with codes and numbers instead of names.
 */
export const loadRuleCatalog = async (rules: readonly PricingRule[]): Promise<RuleCatalog> => {
  const productIds = [
    ...new Set(rules.flatMap((rule) => (rule.productId === null ? [] : [rule.productId]))),
  ];
  const [segments, categories, products] = await Promise.all([
    loadSegments(),
    loadCategories(),
    loadProducts(productIds),
  ]);
  return {
    segments: segments.ok ? segments.data : [],
    categories: categories.ok ? categories.data : [],
    productLabels: products.ok
      ? Object.fromEntries(products.data.map((product) => [product.id, product.label]))
      : {},
  };
};
