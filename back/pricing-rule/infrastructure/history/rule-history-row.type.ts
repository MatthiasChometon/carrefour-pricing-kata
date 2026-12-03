/** An audit row as `json_agg` returns it: the instant as text, the rows as JSON objects. */
export type AuditRow = {
  id: number;
  table_name: string;
  action: string;
  actor: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  occurred_at: string;
};

/** The single row of the history query; count comes back as a string (bigint). */
export type RuleHistoryRow = {
  rule_exists: boolean;
  total: string;
  entries: AuditRow[];
};
