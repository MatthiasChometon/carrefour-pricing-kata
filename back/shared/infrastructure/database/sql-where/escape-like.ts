/** `%`, `_` and the escape character itself match literally in a LIKE pattern once escaped. */
export const escapeLike = (text: string): string =>
  text.replace(/[\\%_]/g, (match) => `\\${match}`);
