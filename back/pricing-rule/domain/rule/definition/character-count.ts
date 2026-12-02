/** Counted in characters (code points), as PostgreSQL's char_length does. */
export const characterCount = (text: string): number => Array.from(text).length;
