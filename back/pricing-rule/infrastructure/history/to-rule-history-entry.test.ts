import { describe, expect, it } from 'vitest';
import type { AuditRow } from './rule-history-row.type.ts';
import { toRuleHistoryEntry } from './to-rule-history-entry.ts';

/** A rule row as `to_jsonb` writes it, the store columns included. */
const storedRule = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 31,
  name: 'Coffee -10 %',
  description: null,
  kind: 'percentage',
  percentage_off: 10,
  amount_off_cents: null,
  buy_quantity: null,
  get_quantity: null,
  product_id: 12,
  category_id: null,
  segment_code: null,
  valid_from: '2026-10-01T00:00:00+02:00',
  valid_until: null,
  priority: 10,
  stackable: false,
  status: 'draft',
  version: 1,
  activated_at: null,
  archived_at: null,
  created_at: '2026-09-15T10:00:00.123+02:00',
  updated_at: '2026-09-15T10:00:00.123+02:00',
  ...overrides,
});

const auditRow = (overrides: Partial<AuditRow> = {}): AuditRow => ({
  id: 1,
  table_name: 'pricing_rule',
  action: 'UPDATE',
  actor: '7',
  before: storedRule(),
  after: storedRule(),
  occurred_at: '2026-09-15T10:00:00.123+00:00',
  ...overrides,
});

describe('toRuleHistoryEntry', () => {
  it('shows a creation as the fields it set, by their API name, store columns left out', () => {
    // Act
    const entry = toRuleHistoryEntry(auditRow({ action: 'INSERT', before: null }));

    // Assert
    expect(entry).toEqual({
      at: new Date('2026-09-15T10:00:00.123Z'),
      actor: '7',
      action: 'created',
      subject: 'rule',
      changes: [
        { field: 'name', from: null, to: 'Coffee -10 %' },
        { field: 'kind', from: null, to: 'percentage' },
        { field: 'percentageOff', from: null, to: 10 },
        { field: 'productId', from: null, to: 12 },
        { field: 'validFrom', from: null, to: '2026-09-30T22:00:00.000Z' },
        { field: 'priority', from: null, to: 10 },
        { field: 'stackable', from: null, to: false },
        { field: 'status', from: null, to: 'draft' },
      ],
    });
  });

  it('shows an update as the fields it changed only', () => {
    // Act
    const entry = toRuleHistoryEntry(
      auditRow({
        after: storedRule({
          status: 'active',
          valid_until: '2026-11-01T00:00:00+01:00',
          version: 2,
          activated_at: '2026-09-16T08:00:00+02:00',
          updated_at: '2026-09-16T08:00:00+02:00',
        }),
      }),
    );

    // Assert
    expect(entry.action).toBe('updated');
    expect(entry.changes).toEqual([
      { field: 'validUntil', from: null, to: '2026-10-31T23:00:00.000Z' },
      { field: 'status', from: 'draft', to: 'active' },
    ]);
  });

  it('keeps an update that changed nothing shown, with no field', () => {
    // Act
    const entry = toRuleHistoryEntry(auditRow({ after: storedRule({ version: 2 }) }));

    // Assert
    expect(entry.changes).toEqual([]);
  });

  it('shows a deletion as the fields the rule had', () => {
    // Act
    const entry = toRuleHistoryEntry(auditRow({ action: 'DELETE', after: null }));

    // Assert
    expect(entry.action).toBe('deleted');
    expect(entry.changes).toContainEqual({ field: 'name', from: 'Coffee -10 %', to: null });
    expect(entry.changes).not.toContainEqual(expect.objectContaining({ field: 'version' }));
  });

  it('shows a time window by its weekday and hours, as HH:MM', () => {
    // Act
    const entry = toRuleHistoryEntry(
      auditRow({
        table_name: 'pricing_rule_time_window',
        action: 'INSERT',
        actor: null,
        before: null,
        after: { pricing_rule_id: 31, iso_weekday: 5, starts_at: '22:00:00', ends_at: '24:00:00' },
      }),
    );

    // Assert
    expect(entry).toMatchObject({
      actor: null,
      action: 'created',
      subject: 'time_window',
      changes: [
        { field: 'isoWeekday', from: null, to: 5 },
        { field: 'startsAt', from: null, to: '22:00' },
        { field: 'endsAt', from: null, to: '24:00' },
      ],
    });
  });

  it('refuses a table the history of a rule does not read', () => {
    // Act & Assert
    expect(() => toRuleHistoryEntry(auditRow({ table_name: 'app_user' }))).toThrow(/table_name/);
  });
});
