import { CandidateRuleFinder } from '../domain/candidates/candidate-rule-finder.ts';
import type { CandidateQuery } from '../domain/candidates/candidate-query.type.ts';
import type { CandidateSearch } from '../domain/candidates/candidate-search.type.ts';
import type { QuotableProduct } from '../domain/candidates/quotable-product.type.ts';

type Catalogue = { products?: QuotableProduct[]; segments: readonly string[] };

/**
 * Returns the products it was given among those asked, with their candidates as given: the SQL
 * selection (validity, segment, time windows) is covered by the adapter integration tests. The
 * known segments are set by each test. Records every query, to check what the use case asked for.
 */
export class InMemoryCandidateRuleFinder extends CandidateRuleFinder {
  readonly queries: CandidateQuery[] = [];
  private readonly products: QuotableProduct[];
  private readonly segments: readonly string[];

  constructor({ products = [], segments }: Catalogue) {
    super();
    this.products = products;
    this.segments = segments;
  }

  find(query: CandidateQuery): Promise<CandidateSearch> {
    this.queries.push(query);
    return Promise.resolve({
      segmentKnown: this.segments.includes(query.segmentCode),
      products: this.products.filter((product) => query.productIds.includes(product.id)),
    });
  }
}
