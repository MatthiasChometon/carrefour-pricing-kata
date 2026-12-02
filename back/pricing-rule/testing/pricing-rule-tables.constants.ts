/**
 * The tables of the pricing-rule slice, emptied between tests. audit_log belongs here: only the
 * triggers on the rules and their time windows write it (migrations 0005 and 0007).
 */
export const PRICING_RULE_TABLES: readonly string[] = [
  'pricing_rule_time_window',
  'pricing_rule',
  'audit_log',
];
