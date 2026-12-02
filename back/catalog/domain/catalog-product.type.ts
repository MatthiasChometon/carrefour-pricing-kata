/** A product as the back-office pickers show it; the price is in integer cents (ADR 0005). */
export type CatalogProduct = {
  id: number;
  ean: string;
  label: string;
  categoryId: number;
  basePriceCents: number;
};
