/**
 * The kinds and statuses of the rules as the reports publish them. The pricing-rule slice owns
 * the rules; the reports keep their own copy of these words so that their API does not move when
 * that slice's model does. A contract test keeps both in step. A draft never applied to a sale,
 * so it is never reported.
 */
export const REPORTED_RULE_KINDS = ['percentage', 'fixed_amount', 'buy_x_get_y'] as const;

export type ReportedRuleKind = (typeof REPORTED_RULE_KINDS)[number];

export const REPORTED_RULE_STATUSES = ['active', 'archived'] as const;

export type ReportedRuleStatus = (typeof REPORTED_RULE_STATUSES)[number];

export const isReportedRuleKind = (value: string): value is ReportedRuleKind =>
  (REPORTED_RULE_KINDS as readonly string[]).includes(value);

export const isReportedRuleStatus = (value: string): value is ReportedRuleStatus =>
  (REPORTED_RULE_STATUSES as readonly string[]).includes(value);
