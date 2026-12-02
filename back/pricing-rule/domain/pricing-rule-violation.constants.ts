/** Every business rule a pricing rule definition can break, with the message shown to clients. */
export const PRICING_RULE_VIOLATIONS = {
  name_blank: 'The name of a pricing rule cannot be blank.',
  name_too_long: 'The name of a pricing rule is at most 120 characters long.',
  description_too_long: 'The description of a pricing rule is at most 1000 characters long.',
  percentage_out_of_range: 'A percentage discount must be greater than 0 and at most 100.',
  percentage_too_precise: 'A percentage discount has at most 2 decimals.',
  amount_not_positive: 'A fixed amount discount is a whole number of cents greater than 0.',
  quantity_below_one: 'The bought and offered quantities are whole numbers of at least 1.',
  single_target: 'A pricing rule targets exactly one product or one category.',
  period_reversed: 'The end of the validity period must be after its start.',
  validity_end_past: 'The end of validity of an active rule cannot be moved into the past.',
  priority_out_of_range: 'The priority is a whole number between 0 and 1000.',
  window_weekday_invalid: 'A time window weekday goes from 1 (Monday) to 7 (Sunday).',
  window_time_invalid: 'A time window bound is a HH:MM time between 00:00 and 24:00.',
  window_reversed: 'A time window must end after it starts.',
  windows_overlap: 'Two time windows of the same weekday overlap.',
} as const;

export type PricingRuleViolation = keyof typeof PRICING_RULE_VIOLATIONS;
