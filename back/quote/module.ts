import { Module } from '@nestjs/common';
import pg from 'pg';
import type { Clock } from '../shared/domain/clock.type.ts';
import { QuoteController } from './application/controller.ts';
import { CandidateRuleFinder } from './domain/candidate-rule-finder.ts';
import { QuoteBasket } from './domain/quote-basket.use-case.ts';
import { PgCandidateRuleFinder } from './infrastructure/pg-candidate-rule-finder.ts';

const systemClock: Clock = () => new Date();

/** Read-only slice: it reads products and pricing rules, and writes nothing. */
@Module({
  controllers: [QuoteController],
  providers: [
    {
      provide: CandidateRuleFinder,
      useFactory: (pool: pg.Pool): CandidateRuleFinder => new PgCandidateRuleFinder(pool),
      inject: [pg.Pool],
    },
    {
      provide: QuoteBasket,
      useFactory: (finder: CandidateRuleFinder): QuoteBasket =>
        new QuoteBasket(finder, systemClock),
      inject: [CandidateRuleFinder],
    },
  ],
})
export class QuoteModule {}
