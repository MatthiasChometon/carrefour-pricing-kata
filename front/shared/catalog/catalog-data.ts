import 'server-only';
import { callApiAsUser } from '@/shared/api/authenticated-client';
import type { ApiResult } from '@/shared/api/api-result';
import type { Category, CustomerSegment, Product } from './catalog.type';

const SEARCH_LIMIT = 20;

/** Every category, for the rule target picker and the labels of the list. */
export const loadCategories = (): Promise<ApiResult<Category[]>> =>
  callApiAsUser((api) => api.GET('/categories'));

/** Every customer segment, for the segment pickers and labels. */
export const loadSegments = (): Promise<ApiResult<CustomerSegment[]>> =>
  callApiAsUser((api) => api.GET('/customer-segments'));

/** Products whose label contains, or whose EAN starts with, the search. */
export const searchProducts = (search: string): Promise<ApiResult<Product[]>> =>
  callApiAsUser((api) =>
    api.GET('/products', { params: { query: { search, limit: SEARCH_LIMIT } } }),
  );

/** The products of these ids, for showing labels next to ids. */
export const loadProducts = async (ids: readonly number[]): Promise<ApiResult<Product[]>> =>
  ids.length === 0
    ? { ok: true, data: [] }
    : callApiAsUser((api) =>
        api.GET('/products', { params: { query: { ids: ids.join(','), limit: ids.length } } }),
      );
