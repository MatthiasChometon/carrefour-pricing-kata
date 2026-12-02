import { applyDecorators, Header } from '@nestjs/common';
import { REPORT_CACHE_CONTROL, REPORT_VARY } from '../report-http.constants.ts';

/** The caching headers of every report GET (see REPORT_CACHE_CONTROL). */
export const ReportCacheHeaders = (): MethodDecorator =>
  applyDecorators(Header('Cache-Control', REPORT_CACHE_CONTROL), Header('Vary', REPORT_VARY));
