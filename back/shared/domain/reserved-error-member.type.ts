/**
 * Names a business error cannot use for its extensions: they are the members every rendered
 * error already has (its kind, code, message, field errors and trace). Plain words, no HTTP: the
 * problem-details filter checks they match its standard members (`ReservedProblemMember`).
 */
export type ReservedErrorMember =
  'type' | 'title' | 'status' | 'detail' | 'instance' | 'code' | 'correlationId' | 'errors';
