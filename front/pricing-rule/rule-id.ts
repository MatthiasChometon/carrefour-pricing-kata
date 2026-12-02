import { parsePositiveId } from '@/shared/validation/positive-id';

/** The rule id of a route segment, or undefined when it cannot be one (the page then 404s). */
export const parseRuleId = (segment: string): number | undefined => parsePositiveId(segment);
