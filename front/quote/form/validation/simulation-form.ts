import { parisWallTimeToInstant } from '@/shared/format/paris-time';
import { parsePositiveId } from '@/shared/validation/positive-id';
import type { QuoteRequest } from '../../quote.type';

/** The API's limits on a basket (QuoteRequestDto). */
export const MAX_BASKET_LINES = 100;
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 999;

/** The segment the API prices for when none is chosen. */
export const DEFAULT_SEGMENT = 'standard';

const WHOLE_NUMBER = /^\d+$/;

/** The simulator form as posted: one productId and quantity per basket line, in order. */
export type SimulationFormValues = {
  lines: { productId: string; quantity: string }[];
  segmentCode: string;
  at: string;
};

/** What can be wrong with a basket before it is sent. */
export type SimulationFieldErrors = {
  /** `invalidProduct`: a line's product id is not a whole number from 1 (a forged post). */
  basket?: 'empty' | 'tooMany' | 'invalidProduct' | 'duplicate';
  /** The positions of the lines whose quantity is not a whole number in 1..999. */
  quantities?: number[];
  at?: 'invalid';
};

export type SimulationCheck =
  { success: true; request: QuoteRequest } | { success: false; errors: SimulationFieldErrors };

const texts = (form: FormData, name: string): string[] =>
  form.getAll(name).map((value) => (typeof value === 'string' ? value : ''));

const text = (form: FormData, name: string): string => texts(form, name)[0] ?? '';

export const readSimulationForm = (form: FormData): SimulationFormValues => {
  const quantities = texts(form, 'lineQuantity');
  return {
    lines: texts(form, 'lineProductId').map((productId, index) => ({
      productId,
      quantity: quantities[index] ?? '',
    })),
    segmentCode: text(form, 'segmentCode'),
    at: text(form, 'at'),
  };
};

const isQuantity = (typed: string): boolean => {
  const quantity = Number(typed.trim());
  return (
    WHOLE_NUMBER.test(typed.trim()) &&
    Number.isSafeInteger(quantity) &&
    quantity >= MIN_QUANTITY &&
    quantity <= MAX_QUANTITY
  );
};

const basketError = (
  lines: SimulationFormValues['lines'],
): SimulationFieldErrors['basket'] | undefined => {
  if (lines.length === 0) {
    return 'empty';
  }
  if (lines.length > MAX_BASKET_LINES) {
    return 'tooMany';
  }
  if (lines.some((line) => parsePositiveId(line.productId) === undefined)) {
    return 'invalidProduct';
  }
  return new Set(lines.map((line) => line.productId)).size === lines.length
    ? undefined
    : 'duplicate';
};

/**
 * Checks the basket like the API does (1..100 lines, each product once, quantities 1..999) and
 * builds the request. The instant is a Paris wall-clock time, sent with its offset; empty means now.
 */
export const validateSimulation = (values: SimulationFormValues): SimulationCheck => {
  const errors: SimulationFieldErrors = {};
  const basket = basketError(values.lines);
  if (basket !== undefined) {
    errors.basket = basket;
  }
  const quantities = values.lines.flatMap((line, index) =>
    isQuantity(line.quantity) ? [] : [index],
  );
  if (quantities.length > 0) {
    errors.quantities = quantities;
  }
  const at = values.at === '' ? undefined : parisWallTimeToInstant(values.at);
  if (values.at !== '' && at === undefined) {
    errors.at = 'invalid';
  }
  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }
  return {
    success: true,
    request: {
      lines: values.lines.map((line) => ({
        productId: Number(line.productId),
        quantity: Number(line.quantity.trim()),
      })),
      segmentCode: values.segmentCode === '' ? DEFAULT_SEGMENT : values.segmentCode,
      ...(at === undefined ? {} : { at: at.toISOString() }),
    },
  };
};
