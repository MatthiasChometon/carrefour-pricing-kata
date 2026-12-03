-- Report publishes which rules sales used (ADR 0026). pricing-rule deletes a draft only when no
-- sale line applied it (ADR 0012); its guard read sale_line_applied_rule, a table report owns
-- (migration 0008), the last read of another slice's table. This view is the published contract:
-- report may reshape its tables as long as the view keeps its column. It is a plain projection of
-- one table, inlined by PostgreSQL, so the guard keeps its index scan on
-- sale_line_applied_rule_rule_idx.
create view report_rule_usage as
select a.pricing_rule_id
from sale_line_applied_rule a;

comment on view report_rule_usage is
  'Published by report (ADR 0026): one row per sale line discount, by the rule that gave it.';
