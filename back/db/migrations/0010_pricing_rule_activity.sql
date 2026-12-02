-- When a rule was really in force: the status says what a rule is now, not since when. A report
-- over a past period needs the instants it was activated and archived, or a rule archived before
-- it ever ran, or activated weeks after its valid_from, would count sales it never saw as eligible.
-- Both are set by the guarded status UPDATE (PgPricingRuleRepository.changeStatus) at the
-- transaction time, which is also the occurred_at of the audit row of that change.
alter table pricing_rule
  add column activated_at timestamptz,
  add column archived_at timestamptz;

-- Backfilling is not a change of the rule: neither audited nor touching updated_at.
alter table pricing_rule disable trigger pricing_rule_audit_trg;
alter table pricing_rule disable trigger pricing_rule_touch_updated_at_trg;

-- From the audit trail: the first row image that shows the rule active, then archived (a rule
-- inserted active already has its INSERT row with that status).
update pricing_rule as rule
set
  activated_at = (
    select min(audit.occurred_at)
    from audit_log as audit
    where audit.table_name = 'pricing_rule'
      and audit.row_id = rule.id
      and audit.after ->> 'status' = 'active'
  ),
  archived_at = (
    select min(audit.occurred_at)
    from audit_log as audit
    where audit.table_name = 'pricing_rule'
      and audit.row_id = rule.id
      and audit.after ->> 'status' = 'archived'
  )
where rule.status <> 'draft';

-- Fallback when the audit trail has no such row (rows loaded before 0005, or audit purged):
--   * active without activation: in force since its creation, created_at;
--   * archived without archiving: archived at its last change, updated_at;
--   * archived without activation: it ran since its creation (created_at) only if some sale line
--     applied it; otherwise it was archived from draft and never was in force (left null).
update pricing_rule as rule
set
  activated_at = coalesce(
    rule.activated_at,
    case
      when rule.status = 'active' then rule.created_at
      when exists (
        select from sale_line_applied_rule as applied where applied.pricing_rule_id = rule.id
      ) then rule.created_at
    end
  ),
  archived_at = case
    when rule.status = 'archived' then coalesce(rule.archived_at, rule.updated_at)
  end
where rule.status <> 'draft';

-- An archiving recorded before the activation (clock skew, hand edits) ends where it starts.
update pricing_rule
set archived_at = activated_at
where archived_at < activated_at;

alter table pricing_rule enable trigger pricing_rule_audit_trg;
alter table pricing_rule enable trigger pricing_rule_touch_updated_at_trg;

alter table pricing_rule
  add constraint pricing_rule_activity_ck check (
    case status
      when 'draft' then activated_at is null and archived_at is null
      when 'active' then activated_at is not null and archived_at is null
      when 'archived' then archived_at is not null
    end
  ),
  add constraint pricing_rule_activity_order_ck check (archived_at >= activated_at);

comment on column pricing_rule.activated_at is
  'When the rule went active; null while draft, and for a rule archived without ever running.';
comment on column pricing_rule.archived_at is 'When the rule was archived; null unless archived.';
