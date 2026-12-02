/** Why siteverify gave no verdict, without the token, the secret or the raw error message. */
export const describeSiteverifyFailure = (error: unknown): string => {
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'siteverify timed out';
  }
  if (error instanceof SyntaxError) {
    return 'siteverify answered malformed JSON';
  }
  return `siteverify unreachable (${error instanceof Error ? error.name : 'unknown error'})`;
};
