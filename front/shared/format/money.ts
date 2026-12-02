/** Euros as people type them: digits, then at most 2 decimals after a dot or a comma. */
const TYPED_EUROS = /^(\d{1,11})(?:[.,](\d{1,2}))?$/;

/**
 * Euros typed in a form ("12", "12.5", "12,50") to integer cents, without any float arithmetic
 * (ADR 0005). Undefined when the text is not such an amount.
 */
export const eurosToCents = (typed: string): number | undefined => {
  const match = TYPED_EUROS.exec(typed.trim());
  if (match === null) {
    return undefined;
  }
  const [, whole = '0', fraction = ''] = match;
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
};

/** Integer cents back to the text a form field shows ("12.50"), the inverse of eurosToCents. */
export const centsToEuroText = (cents: number): string =>
  `${String(Math.trunc(cents / 100))}.${String(cents % 100).padStart(2, '0')}`;

/** Cents as the euros Intl formats; only for display, never for arithmetic. */
export const centsToEuros = (cents: number): number => cents / 100;

/** The number format of every amount shown: euros, in the reader's locale. */
export const EUROS_FORMAT = { style: 'currency', currency: 'EUR' } as const;
