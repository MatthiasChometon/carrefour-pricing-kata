import type { ConstraintProblemMap } from '../../shared/application/http/problem-details/constraint-problems/constraint-problem-map.type.ts';

/** The catalog constraints a client can trip over, registered by CatalogModule. */
export const CATALOG_CONSTRAINT_PROBLEMS: ConstraintProblemMap = {
  product_ean_uq: { detail: 'A product with this EAN already exists.' },
  category_code_uq: { detail: 'A category with this code already exists.' },
};
