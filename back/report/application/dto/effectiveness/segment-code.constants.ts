/**
 * Generous on purpose: the segment codes are 30 characters at most (migration 0001) and an
 * unknown one is refused with 422 unknown_segment; this bound only keeps a query string sane.
 */
export const MAX_SEGMENT_CODE_LENGTH = 64;
