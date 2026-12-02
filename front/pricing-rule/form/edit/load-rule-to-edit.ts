import 'server-only';
import type { ApiResult } from '@/shared/api/api-result';
import { loadProducts } from '@/shared/catalog/catalog-data';
import type { PricingRule } from '../../data/pricing-rule.type';
import { loadRuleOrNotFound } from '../../detail/load-rule-or-not-found';
import { loadRuleFormCatalog, type RuleFormCatalog } from '../load-rule-form-catalog';

/** What the edit page needs: the rule, its product's label, and the form's choices. */
export type RuleToEdit = {
  rule: PricingRule;
  productLabel: string;
  /** Failing on its own: the page then explains the form cannot be filled in. */
  catalog: ApiResult<RuleFormCatalog>;
};

const productLabelOf = async (rule: PricingRule): Promise<string> => {
  if (rule.productId === null) {
    return '';
  }
  const products = await loadProducts([rule.productId]);
  return products.ok ? (products.data[0]?.label ?? '') : '';
};

/**
 * The rule of the route segment (a 404 if there is none) with the form's catalogue, read in
 * parallel; a product label that cannot be read leaves the picker showing the id alone.
 */
export const loadRuleToEdit = async (segment: string): Promise<ApiResult<RuleToEdit>> => {
  const [result, catalog] = await Promise.all([loadRuleOrNotFound(segment), loadRuleFormCatalog()]);
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: { rule: result.data, productLabel: await productLabelOf(result.data), catalog },
  };
};
