import type { ProductSearch } from '../domain/product-search.type.ts';

export type ProductSearchFilters = { where: string; values: unknown[] };

/** `%`, `_` and the escape character itself match literally in a LIKE pattern once escaped. */
const escapeLike = (text: string): string => text.replace(/[\\%_]/g, (match) => `\\${match}`);

/**
 * The WHERE clause of the product search, built only from the criteria present; values always go
 * through placeholders, LIKE wildcards typed by the user match literally.
 */
export const toProductSearchFilters = ({ text, ids }: ProductSearch): ProductSearchFilters => {
  const values: unknown[] = [];
  const placeholder = (value: unknown): string => `$${String(values.push(value))}`;
  const conditions: string[] = [];
  if (text !== undefined) {
    const escaped = escapeLike(text);
    conditions.push(
      `(p.label ilike ${placeholder(`%${escaped}%`)} or p.ean like ${placeholder(`${escaped}%`)})`,
    );
  }
  if (ids !== undefined) {
    conditions.push(`p.id = any(${placeholder(ids)}::bigint[])`);
  }
  return {
    where: conditions.length === 0 ? '' : `where ${conditions.join(' and ')}`,
    values,
  };
};
