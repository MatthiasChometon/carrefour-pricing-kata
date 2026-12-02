import type { CatalogCategory } from '../../domain/catalog-category.type.ts';
import type { CategoryResponse } from './catalog-response.type.ts';

export const toCategoryResponse = (category: CatalogCategory): CategoryResponse => ({
  id: category.id,
  code: category.code,
  label: category.label,
});
