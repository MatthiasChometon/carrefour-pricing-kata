/**
 * The value of a column the query can leave null (outer join) but that must be set on this row.
 * A null here means the query or the schema broke an invariant: fail loudly, never default.
 */
export const requiredColumn = <T>(value: T | null, column: string): T => {
  if (value === null) {
    throw new Error(`The candidate query returned a null ${column} where a value is required.`);
  }
  return value;
};
