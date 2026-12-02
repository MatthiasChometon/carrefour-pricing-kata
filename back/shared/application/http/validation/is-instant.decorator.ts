import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

/** An ISO 8601 date-time with an explicit offset (`Z` or `+02:00`): never a floating local time. */
export const IsInstant = (): PropertyDecorator =>
  applyDecorators(
    IsISO8601({ strict: true, strictSeparator: true }),
    Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/, {
      message:
        '$property must be an ISO 8601 date-time with an offset, e.g. 2026-10-01T00:00:00+02:00',
    }),
  );
