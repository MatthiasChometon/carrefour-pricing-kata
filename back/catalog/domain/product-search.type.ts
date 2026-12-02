/**
 * Which products to return, at most `limit`, ordered by label then id. `text` matches a part of
 * the label (case-insensitive) or the start of the EAN; `ids` keeps only those products. Both
 * absent: the first products by label.
 */
export type ProductSearch = {
  text?: string;
  ids?: number[];
  limit: number;
};
