import { escapeLike } from '../../shared/infrastructure/database/sql-where/escape-like.ts';
import { SqlWhereBuilder } from '../../shared/infrastructure/database/sql-where/sql-where-builder.ts';
import type { SqlWhere } from '../../shared/infrastructure/database/sql-where/sql-where.type.ts';
import type { ProductSearch } from '../domain/product-search.type.ts';

/**
 * The WHERE clause of the product search, built only from the criteria present; LIKE wildcards
 * typed by the user match literally.
 */
export const toProductSearchFilters = ({ text, ids }: ProductSearch): SqlWhere => {
  const filters = new SqlWhereBuilder();
  if (text !== undefined) {
    const escaped = escapeLike(text);
    filters.and(
      `(p.label ilike ${filters.param(`%${escaped}%`)} or p.ean like ${filters.param(`${escaped}%`)})`,
    );
  }
  if (ids !== undefined) {
    filters.and(`p.id = any(${filters.param(ids)}::bigint[])`);
  }
  return filters.build();
};
