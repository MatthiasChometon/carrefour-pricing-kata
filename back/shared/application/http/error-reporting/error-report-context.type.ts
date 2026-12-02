/** Where an unexpected error happened; `requestId` is the problem's `correlationId`. */
export type ErrorReportContext = {
  readonly requestId: string;
  readonly method: string;
  readonly path: string;
};
