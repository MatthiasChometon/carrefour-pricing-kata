import type { CandidateQuery } from './candidate-query.type.ts';
import type { CandidateSearch } from './candidate-search.type.ts';

/**
 * Reads the products of a basket and the rules in force for each of them: active, inside their
 * validity period and time windows (Europe/Paris), open to the segment, targeting the product or
 * its category. One call per basket, whatever its size.
 */
export abstract class CandidateRuleFinder {
  abstract find(query: CandidateQuery): Promise<CandidateSearch>;
}
