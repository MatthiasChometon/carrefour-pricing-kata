/**
 * Stable problem `code` of the constraints a client fixes by changing one field: the back-office
 * places the error on that field. The codes match the domain's (`unknown_segment` of a quote).
 */
export const CONSTRAINT_CODES: Readonly<Record<string, string>> = {
  pricing_rule_product_fk: 'unknown_product',
  pricing_rule_category_fk: 'unknown_category',
  pricing_rule_segment_fk: 'unknown_segment',
};
