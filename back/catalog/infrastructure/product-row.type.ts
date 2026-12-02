/** `bigint` columns come back from pg as strings. */
export type ProductRow = {
  id: string;
  ean: string;
  label: string;
  category_id: number;
  base_price_cents: number;
};
