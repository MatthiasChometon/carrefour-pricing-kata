export type DomainErrorKind =
  | 'invalid'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'unprocessable'
  /** A dependency the use case cannot do without is down (fail closed), e.g. the captcha check. */
  | 'unavailable';
