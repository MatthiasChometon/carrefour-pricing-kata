/** Throws a `RangeError` unless `value` is a whole number at least `min`. */
export const assertWholeNumberAtLeast = (value: number, min: number, what: string): void => {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new RangeError(
      `${what} is a whole number of at least ${String(min)}, not ${String(value)}.`,
    );
  }
};
