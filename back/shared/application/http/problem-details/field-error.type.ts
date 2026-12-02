export type FieldError = {
  /** Dotted path of the offending field in the request body, e.g. `windows.0.startsAt`. */
  field: string;
  message: string;
};
