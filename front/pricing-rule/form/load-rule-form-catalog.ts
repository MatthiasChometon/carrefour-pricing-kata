import 'server-only';
import type { Category, CustomerSegment } from '@/shared/catalog/catalog.type';
import { loadCategories, loadSegments } from '@/shared/catalog/catalog-data';
import type { ApiResult } from '@/shared/api/api-result';

/** The choices of the form's selects. Without them the form cannot be filled in, so it fails. */
export type RuleFormCatalog = {
  categories: readonly Category[];
  segments: readonly CustomerSegment[];
};

export const loadRuleFormCatalog = async (): Promise<ApiResult<RuleFormCatalog>> => {
  const [categories, segments] = await Promise.all([loadCategories(), loadSegments()]);
  if (!categories.ok) {
    return categories;
  }
  if (!segments.ok) {
    return segments;
  }
  return { ok: true, data: { categories: categories.data, segments: segments.data } };
};
