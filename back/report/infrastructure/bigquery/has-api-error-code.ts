/** Errors of the Google client carry the HTTP status of the API answer in `code`. */
export const hasApiErrorCode = (error: unknown, code: number): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === code;
