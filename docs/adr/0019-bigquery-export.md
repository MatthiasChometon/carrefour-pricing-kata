# 0019 — Export the closed daily rule statistics to BigQuery, one partition per day

- Status: Accepted
- Date: 2026-12-02

## Context

The group's data warehouse is BigQuery. Analysts there want the effectiveness of the pricing rules next to the rest of the group's data, without querying OnePrice's PostgreSQL. The kata lists this export as a bonus; it must stay optional: a developer, the CI and the e2e tests run without any Google Cloud account.

The figures to export already exist: `rule_daily_stats_mv` (ADR 0014, lot L6) holds one row per Paris day, rule and customer segment, and `materialized_view_refresh` says when it was last refreshed.

Three properties matter:

- **Idempotent.** A scheduler retries, a person re-runs a day after a back-dated import: exporting the same day twice must leave one copy, not two.
- **Never half a day.** A day still being sold, or sold since the last refresh, must not reach the warehouse as if it were final.
- **Cheap and atomic.** Readers of the warehouse never see a day half replaced, and an export does not cost query bytes for nothing.

## Decision

- **A domain port, `ReportExporter.replaceDays(batch)`,** in the `report` slice. Its contract: every day of `[from, to)` is replaced whole by the rows of that day, and a day without rows is emptied. The use case `ExportRuleDailyStats` decides what to send; adapters only know how to write it.
- **Only closed days are exported.** A day is closed when the last refresh of the view started after it ended (Paris day of `refreshed_at − 15 minutes`, the margin of the reports). A period ending after that answers `409 export_period_not_closed` with `closedUntil`; the default period is the last closed day. The watermark is read before the rows, so a refresh in between can only make the rows fresher, never the check wrong. A period is at most **31 days** (`400 invalid_report_period` beyond).
- **BigQuery adapter: a load job per day into the partition decorator, `WRITE_TRUNCATE`.** For each day, the rows are written as newline-delimited JSON to a private temporary file and loaded into `rule_daily_stats$YYYYMMDD`. A load job replaces the partition atomically, costs no query bytes (load jobs are free), and leaves no streaming buffer that would block a later rewrite. A day without rows has its partition deleted, a load needing at least one row. Rejected:
  - **`MERGE`** from a staging table or from query parameters: billed DML on every run, a staging table to create and clean, and a deleted row must be expressed as `WHEN NOT MATCHED BY SOURCE` scoped to the period.
  - **Streaming inserts (`insertAll`)** with an insert id: deduplication is best effort over about a minute only, and rows in the streaming buffer cannot be deleted or updated for up to 90 minutes, so a re-export would duplicate.
  - **One load job for the whole period with `WRITE_TRUNCATE`** on the table: it would erase every other day.
- **The table is code** (`rule-daily-stats-table.schema.ts`): created on the first export if missing, partitioned by `sales_day` (`DAY`), clustered by `pricing_rule_id`, one column per figure of the view at the time plus `exported_at` (the `attributed_revenue_cents` that `0016` added to the view is not exported, [ADR 0027](0027-attributed-revenue-and-uplift-limits.md)). Partitioning makes the replacement per day possible and lets a query over a period read only its days; clustering keeps the history of one rule in few blocks. The 31-day bound keeps an export far below the quota of 1,500 load jobs per table and per day.
- **Configuration validated at startup**: `BIGQUERY_PROJECT_ID` and `BIGQUERY_DATASET` together or not at all, `BIGQUERY_TABLE` (default `rule_daily_stats`), `BIGQUERY_LOCATION` (default `EU`), and `GOOGLE_APPLICATION_CREDENTIALS` must name an existing file when set. Credentials come from Application Default Credentials: a key file, `gcloud auth application-default login`, or the service account attached to the workload, which is the one to prefer in production (no key to leak). The account needs `roles/bigquery.dataEditor` on the dataset and `roles/bigquery.jobUser` on the project.
- **Without those settings, a disabled adapter answers `503 report_export_disabled`** rather than a silent no-op: the API starts, and nobody believes data was exported when it was not.
- **Two triggers on the same use case:**
  - `POST /reports/exports` (body `{from?, to?}`), `pricing_manager` only, 2 per minute and per user (the per-user guard of the refresh, ADR 0011), synchronous, answers the summary (`days`, `rows`, `exportedAt`).
  - `pnpm --filter @oneprice/back report:export [--from] [--to]`, for a scheduler that holds no user token (a nightly job right after the refresh). `report:export` builds then runs; `report:export:run` only runs the `dist/` already built, which is what the scheduler calls after a deploy. It prints the summary as JSON and exits with 1 on a refused period, a bad argument or an invalid configuration.
- **Tests never call Google Cloud.** The adapter depends on a narrow structural type of the client (`ExportDataset`), which the real `Dataset` satisfies; its unit test passes a fake that records the calls. The e2e tests swap the port for `InMemoryReportExporter` (in `report/testing/`) and check the 503 of the disabled adapter.

## Consequences

- Re-running an export is always safe and is the recovery path: days are loaded one after the other, so a failure leaves the earlier days exported and the later ones as they were.
- Rows carry `exported_at`; a re-export changes only that column for an unchanged day.
- The export is synchronous: 31 days are 31 load jobs of a few seconds each. Within the HTTP timeout for a typical day or week; a month is better run from the command line. Moving it to a background job with a status resource would be the next step if exports grew.
- The warehouse is only as fresh as the last refresh of the view: the scheduler must refresh (`POST /reports/refresh` or `select refresh_rule_daily_stats()`) before it exports.
- A rule's name or kind is not exported, only its id: the warehouse joins on it with its own copy of the reference data. Exporting the rules themselves would be another table and another ADR.
- The export never runs against real BigQuery in CI: the adapter's calls are checked on the fake, not on Google's side. Trying it against a sandbox project only takes the settings of `back/.env.example`; the BigQuery emulator was not worth one more container for a bonus.
- Acceptance criteria 11.1 to 11.12 of [`docs/acceptance-criteria.md`](../acceptance-criteria.md) pin this behaviour, each one linked to its test.
