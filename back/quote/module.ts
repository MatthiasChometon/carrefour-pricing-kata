import { Module } from '@nestjs/common';
import pg from 'pg';
import type { Clock } from '../shared/domain/clock.type.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { QuoteController } from './application/controller.ts';
import { CandidateRuleFinder } from './domain/candidates/candidate-rule-finder.ts';
import { BasketPricer } from './domain/pricing/basket-pricer.ts';
import { RuleConflictResolver } from './domain/pricing/rule-conflict-resolver.ts';
import { QuoteBasket } from './domain/quote-basket.use-case.ts';
import { PgCandidateRuleFinder } from './infrastructure/pg-candidate-rule-finder.ts';

/**
 * Read-only slice: it reads the read models catalog and pricing-rule publish (ADR 0023), and
 * writes nothing. The domain services are stateless, so they are built here, not injected.
 */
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
      useFactory: (finder: CandidateRuleFinder, clock: Clock): QuoteBasket =>
        new QuoteBasket(finder, new BasketPricer(new RuleConflictResolver()), clock),
      inject: [CandidateRuleFinder, CLOCK],
    },
  ],
})
export class QuoteModule {}
