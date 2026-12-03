import { bodyOf, get } from '../lib/api-client.ts';
import { expectStatus } from '../lib/expect-status.ts';
import { pick, SEGMENTS } from '../lib/random.ts';
import { SEEDED_RULE_ID } from '../seed/seeded-rule.constants.ts';

/** The promotion period of the seeded sales (back/db/seed/0004_sales.sql), as instants and days. */
const PERIOD = { from: '2026-09-01T00:00:00Z', to: '2026-12-01T00:00:00Z' } as const;
const DAYS = { from: '2026-09-01', to: '2026-11-30' } as const;

const METRICS = ['revenue', 'attributedRevenue', 'discount', 'units', 'usage'] as const;

type EffectivenessPage = { readonly items: readonly { readonly ruleId: number }[] };

/**
 * The reports screen: the effectiveness table and the top rules, then the daily series and the
 * uplift of one rule of the table (a seeded one if the table is empty). The materialized view is never refreshed here: the refresh is
 * limited to 2 per minute and per user by design (ADR 0011), it is not a load path.
 */
export const readReports = (token: string): void => {
  const table = get(
    '/reports/rules/effectiveness',
    { name: 'report_effectiveness', kind: 'read', token },
    { ...PERIOD, segmentCode: pick([undefined, ...SEGMENTS]), sort: pick(METRICS), pageSize: 20 },
  );
  expectStatus(table, 200, 'effectiveness report');
  const top = get(
    '/reports/rules/top',
    { name: 'report_top', kind: 'read', token },
    { ...PERIOD, metric: pick(METRICS), limit: 10 },
  );
  expectStatus(top, 200, 'top rules report');

  const ruleId =
    (table.status === 200 ? bodyOf<EffectivenessPage>(table).items[0]?.ruleId : undefined) ??
    SEEDED_RULE_ID;
  const daily = get(
    `/reports/rules/${ruleId}/daily`,
    { name: 'report_daily', kind: 'read', token },
    DAYS,
  );
  expectStatus(daily, 200, 'daily report');
  const uplift = get(`/reports/rules/${ruleId}/uplift`, {
    name: 'report_uplift',
    kind: 'read',
    token,
  });
  expectStatus(uplift, 200, 'uplift report');
};
