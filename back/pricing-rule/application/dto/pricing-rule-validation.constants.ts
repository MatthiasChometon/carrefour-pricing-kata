/** The limits of the domain, re-exported so that OpenAPI tells the truth. */
export { MAX_DESCRIPTION_LENGTH } from '../../domain/rule/definition/rule-description.ts';
export { MAX_NAME_LENGTH } from '../../domain/rule/definition/rule-name.ts';

/** The largest ids the columns hold: category.id is a smallint, product.id a bigint read as a JS number. */
export const MAX_CATEGORY_ID = 32_767;
export const MAX_PRODUCT_ID = Number.MAX_SAFE_INTEGER;

export const MAX_TIME_WINDOWS = 50;
