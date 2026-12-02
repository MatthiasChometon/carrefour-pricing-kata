/** A till receipt rarely passes a hundred distinct products; the limit bounds the query. */
export const MAX_QUOTE_LINES = 100;
export const MAX_QUANTITY = 999;

/** product.id is a bigint read as a JS number. */
export const MAX_PRODUCT_ID = Number.MAX_SAFE_INTEGER;

/** customer_segment.code is `^[a-z_]{1,30}$`. */
export const MAX_SEGMENT_CODE_LENGTH = 30;
