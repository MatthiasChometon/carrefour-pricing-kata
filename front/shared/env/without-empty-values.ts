/** `FOO=` in a .env file means "not set": empty strings fall back to the defaults. */
export const withoutEmptyValues = (
  source: Record<string, string | undefined>,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(source).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== '',
    ),
  );
