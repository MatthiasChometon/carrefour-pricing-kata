import { describe, expect, it } from 'vitest';
import { ConstraintProblems } from './constraint-problems.ts';

describe('ConstraintProblems', () => {
  it('finds a problem registered by a slice, and nothing for an unknown constraint', () => {
    const constraints = new ConstraintProblems();
    constraints.register({ product_ean_uq: { detail: 'A product with this EAN already exists.' } });

    expect(constraints.find('product_ean_uq')).toEqual({
      detail: 'A product with this EAN already exists.',
    });
    expect(constraints.find('other_uq')).toBeUndefined();
    expect(constraints.find(undefined)).toBeUndefined();
  });

  it('refuses a constraint registered twice, so two slices cannot fight over a name', () => {
    const constraints = new ConstraintProblems();
    constraints.register({ product_ean_uq: { detail: 'First.' } });

    expect(() => {
      constraints.register({ product_ean_uq: { detail: 'Second.' } });
    }).toThrow('product_ean_uq');
  });
});
