import { parseId } from '../../../shared/application/http/validation/id-param/parse-id.ts';

/**
 * `"12,7"` → `[12, 7]`, each part read like a path id; a part that is not one becomes NaN, which
 * the integer check then rejects, so `1e3`, `0` or `-4` never slip through as numbers.
 */
export const toIdList = (value: unknown): unknown =>
  typeof value === 'string'
    ? value.split(',').map((part) => parseId(part.trim()) ?? Number.NaN)
    : value;
