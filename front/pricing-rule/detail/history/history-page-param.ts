import { z } from 'zod';

type SearchParams = Record<string, string | string[] | undefined>;

const HISTORY_PAGE = z.coerce.number().int().min(1).max(1_000_000);

/**
 * The page of a rule's history the URL asks for (`?historyPage=`); a missing or wrong one is the
 * first.
 */
export const parseHistoryPage = (search: SearchParams): number => {
  const value = search.historyPage;
  const parsed = HISTORY_PAGE.safeParse(Array.isArray(value) ? value[0] : value);
  return parsed.success ? parsed.data : 1;
};
