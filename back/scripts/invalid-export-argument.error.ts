/** A command-line argument of report:export the script refuses before starting anything. */
export class InvalidExportArgumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidExportArgumentError';
  }
}
