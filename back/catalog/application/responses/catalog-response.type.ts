/** The JSON bodies of the catalog routes; the `*ResponseDto` classes describe them to OpenAPI. */
export type ProductResponse = {
  id: number;
  ean: string;
  label: string;
  categoryId: number;
  basePriceCents: number;
};

export type CategoryResponse = {
  id: number;
  code: string;
  label: string;
};

export type CustomerSegmentResponse = {
  code: string;
  label: string;
};
