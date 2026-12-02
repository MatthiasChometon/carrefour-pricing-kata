/**
 * Readable message for each named database constraint a client can trip over. Constraint names
 * never reach the client: an unlisted one falls back to a generic message.
 */
export const CONSTRAINT_MESSAGES: Readonly<Record<string, string>> = {
  app_user_email_uq: 'A user with this email already exists.',
  product_ean_uq: 'A product with this EAN already exists.',
  category_code_uq: 'A category with this code already exists.',
  pricing_rule_product_fk: 'The targeted product does not exist.',
  pricing_rule_category_fk: 'The targeted category does not exist.',
  pricing_rule_segment_fk: 'The customer segment does not exist.',
  pricing_rule_single_target_ck: 'A pricing rule targets exactly one product or one category.',
  pricing_rule_percentage_range_ck: 'A percentage discount must be greater than 0 and at most 100.',
  pricing_rule_period_ck: 'The end of the validity period must be after its start.',
  pricing_rule_priority_ck: 'The priority must be between 0 and 1000.',
  pricing_rule_time_window_pk: 'This time window is already defined for the rule.',
  pricing_rule_time_window_order_ck: 'A time window must end after it starts.',
};
