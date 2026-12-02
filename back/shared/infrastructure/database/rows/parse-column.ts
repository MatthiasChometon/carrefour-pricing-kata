/**
 * Column parsers: a value the schema should never produce fails loudly, naming the column,
 * instead of slipping into the domain.
 */
export const oneOf = <T extends string>(
  allowed: readonly T[],
  value: string,
  column: string,
): T => {
  const match = allowed.find((candidate) => candidate === value);
  if (match === undefined) {
    throw new Error(`The column ${column} holds an unknown value: ${value}.`);
  }
  return match;
};

/** A bigint column, which node-postgres returns as a string. */
export const wholeNumber = (value: string, column: string): number => {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`The column ${column} holds ${value}, not a safe whole number.`);
  }
  return parsed;
};
