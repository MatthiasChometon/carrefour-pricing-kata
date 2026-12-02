import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

/** A real calendar date written `YYYY-MM-DD` (IsISO8601 strict refuses 2026-02-30). */
export const IsCalendarDay = (): PropertyDecorator =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be a date like 2026-11-01' }),
  );
