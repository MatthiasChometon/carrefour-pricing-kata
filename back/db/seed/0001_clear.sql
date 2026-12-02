-- Makes the seed rerunnable and its identifiers deterministic; reference segments are kept.
truncate sale_line_applied_rule, sale_line, sale, pricing_rule_time_window, pricing_rule, product, category, audit_log
restart identity;
