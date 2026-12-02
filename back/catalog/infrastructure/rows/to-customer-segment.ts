import type { CustomerSegment } from '../../domain/customer-segment.type.ts';
import type { CustomerSegmentRow } from './customer-segment-row.type.ts';

export const toCustomerSegment = (row: CustomerSegmentRow): CustomerSegment => ({
  code: row.code,
  label: row.label,
});
