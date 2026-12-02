import type { Pool } from 'pg';
import { CandidateRuleFinder } from '../domain/candidates/candidate-rule-finder.ts';
import type { CandidateQuery } from '../domain/candidates/candidate-query.type.ts';
import type { CandidateSearch } from '../domain/candidates/candidate-search.type.ts';
import { CANDIDATE_QUERY } from './query/candidate-query.sql.ts';
import type { CandidateRow } from './rows/candidate-row.type.ts';
import { toCandidateSearch } from './rows/to-candidate-search.ts';

/** One parameterised query per basket, whatever its size: no N+1 (see sql-optimisation.md). */
export class PgCandidateRuleFinder extends CandidateRuleFinder {
  constructor(private readonly pool: Pool) {
    super();
  }

  async find({ productIds, segmentCode, at }: CandidateQuery): Promise<CandidateSearch> {
    const { rows } = await this.pool.query<CandidateRow>(CANDIDATE_QUERY, [
      productIds,
      segmentCode,
      at,
    ]);
    return toCandidateSearch(rows);
  }
}
