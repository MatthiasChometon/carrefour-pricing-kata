/** The same limits as the domain and the database, so that OpenAPI tells the truth. */
export const MAX_NAME_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 1000;

/** The largest ids the columns hold: category.id is a smallint, product.id a bigint read as a JS number. */
export const MAX_CATEGORY_ID = 32_767;
export const MAX_PRODUCT_ID = Number.MAX_SAFE_INTEGER;

export const MAX_TIME_WINDOWS = 50;
