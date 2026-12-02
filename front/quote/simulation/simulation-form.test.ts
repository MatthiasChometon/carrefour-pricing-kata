import { describe, expect, it } from 'vitest';
import {
  readSimulationForm,
  validateSimulation,
  type SimulationFieldErrors,
  type SimulationFormValues,
} from './simulation-form';

const basket = (
  lines: [string, string][],
  overrides: Partial<SimulationFormValues> = {},
): SimulationFormValues => ({
  lines: lines.map(([productId, quantity]) => ({ productId, quantity })),
  segmentCode: 'loyalty',
  at: '2027-01-15T18:30',
  ...overrides,
});

describe('readSimulationForm', () => {
  it('pairs the repeated product and quantity fields in order', () => {
    const form = new FormData();
    form.append('lineProductId', '12');
    form.append('lineQuantity', '3');
    form.append('lineProductId', '7');
    form.append('lineQuantity', '1');
    form.append('segmentCode', 'pass');
    form.append('at', '2027-01-15T18:30');

    expect(readSimulationForm(form)).toEqual({
      lines: [
        { productId: '12', quantity: '3' },
        { productId: '7', quantity: '1' },
      ],
      segmentCode: 'pass',
      at: '2027-01-15T18:30',
    });
  });
});

describe('validateSimulation', () => {
  it('sends integer ids and quantities, and the Paris instant in UTC', () => {
    expect(
      validateSimulation(
        basket([
          ['12', '3'],
          ['7', ' 999 '],
        ]),
      ),
    ).toEqual({
      success: true,
      request: {
        lines: [
          { productId: 12, quantity: 3 },
          { productId: 7, quantity: 999 },
        ],
        segmentCode: 'loyalty',
        at: '2027-01-15T17:30:00.000Z',
      },
    });
  });

  it('leaves the instant out when it is empty: the API then prices now', () => {
    const check = validateSimulation(basket([['12', '1']], { at: '' }));
    expect(check.success && check.request.at).toBeUndefined();
  });

  it.each<[string, SimulationFormValues, SimulationFieldErrors]>([
    ['an empty basket', basket([]), { basket: 'empty' }],
    [
      'a repeated product',
      basket([
        ['12', '1'],
        ['12', '2'],
      ]),
      { basket: 'duplicate' },
    ],
    [
      'more than 100 lines',
      basket(Array.from({ length: 101 }, (_, index): [string, string] => [String(index + 1), '1'])),
      { basket: 'tooMany' },
    ],
    ...['', 'abc', 'NaN', '0', '-3', '1.5', '1e3', '9007199254740992'].map(
      (productId): [string, SimulationFormValues, SimulationFieldErrors] => [
        `a product id of ${JSON.stringify(productId)}`,
        basket([
          ['12', '1'],
          [productId, '1'],
        ]),
        { basket: 'invalidProduct' },
      ],
    ),
    [
      'quantities out of 1..999 or not whole',
      basket([
        ['1', '0'],
        ['2', '1000'],
        ['3', '1.5'],
        ['4', ''],
        ['5', '1'],
      ]),
      { quantities: [0, 1, 2, 3] },
    ],
    [
      'an instant that does not exist',
      basket([['1', '1']], { at: '2027-02-31T10:00' }),
      { at: 'invalid' },
    ],
  ])('refuses %s', (_case, values, errors) => {
    expect(validateSimulation(values)).toEqual({ success: false, errors });
  });
});
