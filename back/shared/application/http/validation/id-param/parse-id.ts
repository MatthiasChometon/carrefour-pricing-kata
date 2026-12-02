/** Digits only, no leading zero: rejects `1e3`, `0x10`, ` 5`, `+5` and `1.0` that `Number()` accepts. */
const ID_PATTERN = /^[1-9]\d*$/;

/** A database id written in text: a positive integer within the safe range, else `undefined`. */
export const parseId = (text: string): number | undefined => {
  const id = ID_PATTERN.test(text) ? Number(text) : Number.NaN;
  return Number.isSafeInteger(id) ? id : undefined;
};
