import { DomainError } from './domain-error.ts';

export class UnknownSegmentError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'unknown_segment';

  constructor(segmentCode: string) {
    super(`No customer segment has the code "${segmentCode}".`);
  }
}
