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

/** A numeric column, which node-postgres returns as a string. */
export const finiteNumber = (value: string, column: string): number => {
  const parsed = Number(value);
  if (value.trim() === '' || !Number.isFinite(parsed)) {
    throw new Error(`The column ${column} holds ${value}, not a finite number.`);
  }
  return parsed;
};

/** An integer column (smallint, integer), which node-postgres returns as a number. */
export const integer = (value: unknown, column: string): number => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(`The column ${column} holds ${String(value)}, not an integer.`);
  }
  return value;
};

export const text = (value: unknown, column: string): string => {
  if (typeof value !== 'string') {
    throw new Error(`The column ${column} holds ${String(value)}, not a text.`);
  }
  return value;
};

export const flag = (value: unknown, column: string): boolean => {
  if (typeof value !== 'boolean') {
    throw new Error(`The column ${column} holds ${String(value)}, not a boolean.`);
  }
  return value;
};

/** A timestamptz column, which node-postgres returns as a `Date`. */
export const instant = (value: unknown, column: string): Date => {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new Error(`The column ${column} holds ${String(value)}, not a valid instant.`);
  }
  return value;
};
