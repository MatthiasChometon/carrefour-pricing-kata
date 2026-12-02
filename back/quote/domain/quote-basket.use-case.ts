import type { Clock } from '../../shared/domain/clock.type.ts';
import type { CandidateRuleFinder } from './candidates/candidate-rule-finder.ts';
import type { CandidateSearch } from './candidates/candidate-search.type.ts';
import { DEFAULT_SEGMENT_CODE } from './request/default-segment.constants.ts';
import { priceLine } from './line-pricing/price-line.ts';
import type { QuotableProduct } from './candidates/quotable-product.type.ts';
import type { QuoteRequest } from './request/quote-request.type.ts';
import type { Quote } from './quote.type.ts';
import { sumLines } from './sum-lines.ts';
import { UnknownProductsError } from './request/unknown-products.error.ts';
import { UnknownSegmentError } from './request/unknown-segment.error.ts';

/**
 * Prices a basket for a segment at an instant. Read-only: nothing is stored, nothing audited.
 * The candidates come from one read; the conflicts are resolved here, line by line.
 */
export class QuoteBasket {
  constructor(
    private readonly finder: CandidateRuleFinder,
    private readonly clock: Clock,
  ) {}

  async execute(request: QuoteRequest): Promise<Quote> {
    const segmentCode = request.segmentCode ?? DEFAULT_SEGMENT_CODE;
    const at = request.at ?? this.clock();
    const productIds = request.lines.map((line) => line.productId);
    const search = await this.finder.find({ productIds, segmentCode, at });
    const products = knownProducts(search, segmentCode, productIds);
    const lines = request.lines.map(({ productId, quantity }) =>
      priceLine(productOf(products, productId), quantity),
    );
    return { ...sumLines(lines), segmentCode, at };
  }
}

/** The products by id, once sure that the segment and every requested product exist. */
const knownProducts = (
  search: CandidateSearch,
  segmentCode: string,
  productIds: readonly number[],
): Map<number, QuotableProduct> => {
  if (!search.segmentKnown) {
    throw new UnknownSegmentError(segmentCode);
  }
  const products = new Map(search.products.map((product) => [product.id, product]));
  const unknownIds = productIds.filter((id) => !products.has(id));
  if (unknownIds.length > 0) {
    throw new UnknownProductsError(unknownIds);
  }
  return products;
};

/** A product `knownProducts` vouched for; a miss here is a bug, not a client error. */
const productOf = (
  products: ReadonlyMap<number, QuotableProduct>,
  productId: number,
): QuotableProduct => {
  const product = products.get(productId);
  if (product === undefined) {
    throw new Error(`Product ${String(productId)} was checked as known but is missing.`);
  }
  return product;
};
