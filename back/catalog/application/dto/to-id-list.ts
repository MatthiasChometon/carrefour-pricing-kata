/**
 * `"12,7"` → `[12, 7]`; a part that is not made of digits becomes NaN, which the integer check
 * then rejects, so `1e3` or `-4` never slip through as numbers.
 */
export const toIdList = (value: unknown): unknown =>
  typeof value === 'string'
    ? value.split(',').map((part) => (/^\d+$/.test(part.trim()) ? Number(part) : Number.NaN))
    : value;
