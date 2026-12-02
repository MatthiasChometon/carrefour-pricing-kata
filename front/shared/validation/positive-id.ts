const POSITIVE_ID = /^[1-9]\d{0,15}$/;

/** A database id: a whole number from 1 to Number.MAX_SAFE_INTEGER. */
export const isPositiveId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;

/** The id written in a text (route segment, form field), or undefined when it cannot be one. */
export const parsePositiveId = (text: string): number | undefined => {
  if (!POSITIVE_ID.test(text)) {
    return undefined;
  }
  const id = Number(text);
  return isPositiveId(id) ? id : undefined;
};
