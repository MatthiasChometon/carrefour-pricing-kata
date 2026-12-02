import { Module } from '@nestjs/common';
import pg from 'pg';
import type { Clock } from '../shared/domain/clock.type.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { PricingRuleController } from './application/controller.ts';
import { ChangePricingRuleStatus } from './domain/status/change-pricing-rule-status.use-case.ts';
import { CreatePricingRule } from './domain/create-pricing-rule.use-case.ts';
import { DeletePricingRule } from './domain/delete-pricing-rule.use-case.ts';
import { GetPricingRule } from './domain/get-pricing-rule.use-case.ts';
import { ListPricingRules } from './domain/listing/list-pricing-rules.use-case.ts';
import { PricingRuleRepository } from './domain/pricing-rule-repository.ts';
import { UpdatePricingRule } from './domain/editing/update-pricing-rule.use-case.ts';
import { PgPricingRuleRepository } from './infrastructure/pg-pricing-rule-repository.ts';

/** Use cases get the repository (and the clock); factories keep the domain free of Nest decorators. */
@Module({
  controllers: [PricingRuleController],
  providers: [
    {
      provide: PricingRuleRepository,
      useFactory: (pool: pg.Pool): PricingRuleRepository => new PgPricingRuleRepository(pool),
      inject: [pg.Pool],
    },
    {
      provide: CreatePricingRule,
      useFactory: (rules: PricingRuleRepository): CreatePricingRule => new CreatePricingRule(rules),
      inject: [PricingRuleRepository],
    },
    {
      provide: ListPricingRules,
      useFactory: (rules: PricingRuleRepository): ListPricingRules => new ListPricingRules(rules),
      inject: [PricingRuleRepository],
    },
    {
      provide: GetPricingRule,
      useFactory: (rules: PricingRuleRepository): GetPricingRule => new GetPricingRule(rules),
      inject: [PricingRuleRepository],
    },
    {
      provide: UpdatePricingRule,
      useFactory: (rules: PricingRuleRepository, clock: Clock): UpdatePricingRule =>
        new UpdatePricingRule(rules, clock),
      inject: [PricingRuleRepository, CLOCK],
    },
    {
      provide: ChangePricingRuleStatus,
      useFactory: (rules: PricingRuleRepository, clock: Clock): ChangePricingRuleStatus =>
        new ChangePricingRuleStatus(rules, clock),
      inject: [PricingRuleRepository, CLOCK],
    },
    {
      provide: DeletePricingRule,
      useFactory: (rules: PricingRuleRepository): DeletePricingRule => new DeletePricingRule(rules),
      inject: [PricingRuleRepository],
    },
  ],
})
export class PricingRuleModule {}
