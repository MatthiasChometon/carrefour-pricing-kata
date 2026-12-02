import { describe, expect, it } from 'vitest';
import type { CandidateRow } from './candidate-row.type.ts';
import { toCandidateSearch } from './to-candidate-search.ts';

const ruleRow = (overrides: Partial<CandidateRow> = {}): CandidateRow => ({
  segment_known: true,
  product_id: '7',
  label: 'Espresso coffee 250 g',
  base_price_cents: 450,
  rule_id: '3',
  rule_name: 'Coffee -10 %',
  kind: 'percentage',
  basis_points: 1000,
  amount_off_cents: null,
  buy_quantity: null,
  get_quantity: null,
  priority: 100,
  stackable: false,
  ...overrides,
});

describe('toCandidateSearch', () => {
  it('folds the rows of a product into its candidates, one per kind', () => {
    const search = toCandidateSearch([
      ruleRow(),
      ruleRow({
        rule_id: '4',
        rule_name: 'Coffee -0.20',
        kind: 'fixed_amount',
        basis_points: null,
        amount_off_cents: 20,
      }),
      ruleRow({
        rule_id: '5',
        rule_name: 'Coffee 2+1',
        kind: 'buy_x_get_y',
        basis_points: null,
        buy_quantity: 2,
        get_quantity: 1,
      }),
    ]);

    expect(search.products).toHaveLength(1);
    expect(search.products[0]?.candidates.map(({ discount }) => discount)).toEqual([
      { kind: 'percentage', basisPoints: 1000 },
      { kind: 'fixed_amount', amountOffCents: 20 },
      { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 },
    ]);
  });

  it('throws on a kind it does not know instead of guessing one', () => {
    const row = { ...ruleRow(), kind: 'free_gift' } as unknown as CandidateRow;

    expect(() => toCandidateSearch([row])).toThrow('Unknown pricing rule kind "free_gift"');
  });

  it.each([
    { column: 'label', row: ruleRow({ label: null }) },
    { column: 'rule_name', row: ruleRow({ rule_name: null }) },
    { column: 'basis_points', row: ruleRow({ basis_points: null }) },
    { column: 'stackable', row: ruleRow({ stackable: null }) },
  ])('throws on a null $column instead of defaulting it', ({ column, row }) => {
    expect(() => toCandidateSearch([row])).toThrow(`null ${column}`);
  });

  it('throws when the query answers no row at all', () => {
    expect(() => toCandidateSearch([])).toThrow('no row');
  });
});
