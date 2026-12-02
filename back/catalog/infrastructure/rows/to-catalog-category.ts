import type { CatalogCategory } from '../../domain/catalog-category.type.ts';
import type { CategoryRow } from './category-row.type.ts';

export const toCatalogCategory = (row: CategoryRow): CatalogCategory => ({
  id: row.id,
  code: row.code,
  label: row.label,
});
