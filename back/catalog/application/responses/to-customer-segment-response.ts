import type { CustomerSegment } from '../../domain/customer-segment.type.ts';
import type { CustomerSegmentResponse } from './catalog-response.type.ts';

export const toCustomerSegmentResponse = (segment: CustomerSegment): CustomerSegmentResponse => ({
  code: segment.code,
  label: segment.label,
});
