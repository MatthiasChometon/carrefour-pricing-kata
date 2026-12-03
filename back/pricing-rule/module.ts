import { Module } from '@nestjs/common';
import pg from 'pg';
import { ConstraintProblems } from '../shared/application/http/problem-details/constraint-problems/constraint-problems.ts';
import type { Clock } from '../shared/domain/clock.type.ts';
import { DomainEventPublisher } from '../shared/domain/events/domain-event-publisher.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { LoggingDomainEventPublisher } from '../shared/infrastructure/events/logging-domain-event-publisher.ts';
import { PricingRuleController } from './application/controller.ts';
import { PRICING_RULE_CONSTRAINT_PROBLEMS } from './application/pricing-rule-constraint-problems.constants.ts';
import { ChangePricingRuleStatus } from './domain/status/change-pricing-rule-status.use-case.ts';
import { CreatePricingRule } from './domain/create-pricing-rule.use-case.ts';
import { DeletePricingRule } from './domain/delete-pricing-rule.use-case.ts';
import { GetPricingRule } from './domain/get-pricing-rule.use-case.ts';
import { ListPricingRules } from './domain/listing/list-pricing-rules.use-case.ts';
import { PricingRuleRepository } from './domain/pricing-rule-repository.ts';
import { GetRuleShadowing } from './domain/shadowing/get-rule-shadowing.use-case.ts';
import { GetRuleHistory } from './domain/history/get-rule-history.use-case.ts';
import { RuleHistoryReader } from './domain/history/rule-history-reader.ts';
import { ShadowingSceneFinder } from './domain/shadowing/scene/shadowing-scene-finder.ts';
import { UpdatePricingRule } from './domain/editing/update-pricing-rule.use-case.ts';
import { PgPricingRuleRepository } from './infrastructure/pg-pricing-rule-repository.ts';
import { PgShadowingSceneFinder } from './infrastructure/shadowing/pg-shadowing-scene-finder.ts';
import { PgRuleHistoryReader } from './infrastructure/history/pg-rule-history-reader.ts';

/**
 * Use cases get the repository, the event publisher and the clock; factories keep the domain free
 * of Nest decorators.
 */
@Module({
  controllers: [PricingRuleController],
  providers: [
    {
      provide: PricingRuleRepository,
      useFactory: (pool: pg.Pool): PricingRuleRepository => new PgPricingRuleRepository(pool),
      inject: [pg.Pool],
    },
    {
      provide: ShadowingSceneFinder,
      useFactory: (pool: pg.Pool): ShadowingSceneFinder => new PgShadowingSceneFinder(pool),
      inject: [pg.Pool],
    },
    {
      provide: RuleHistoryReader,
      useFactory: (pool: pg.Pool): RuleHistoryReader => new PgRuleHistoryReader(pool),
      inject: [pg.Pool],
    },
    { provide: DomainEventPublisher, useClass: LoggingDomainEventPublisher },
    {
      provide: CreatePricingRule,
      useFactory: (
        rules: PricingRuleRepository,
        events: DomainEventPublisher,
        clock: Clock,
      ): CreatePricingRule => new CreatePricingRule(rules, events, clock),
      inject: [PricingRuleRepository, DomainEventPublisher, CLOCK],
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
      useFactory: (
        rules: PricingRuleRepository,
        events: DomainEventPublisher,
        clock: Clock,
      ): UpdatePricingRule => new UpdatePricingRule(rules, events, clock),
      inject: [PricingRuleRepository, DomainEventPublisher, CLOCK],
    },
    {
      provide: ChangePricingRuleStatus,
      useFactory: (
        rules: PricingRuleRepository,
        events: DomainEventPublisher,
        clock: Clock,
      ): ChangePricingRuleStatus => new ChangePricingRuleStatus(rules, events, clock),
      inject: [PricingRuleRepository, DomainEventPublisher, CLOCK],
    },
    {
      provide: DeletePricingRule,
      useFactory: (
        rules: PricingRuleRepository,
        events: DomainEventPublisher,
        clock: Clock,
      ): DeletePricingRule => new DeletePricingRule(rules, events, clock),
      inject: [PricingRuleRepository, DomainEventPublisher, CLOCK],
    },
    {
      provide: GetRuleShadowing,
      useFactory: (scenes: ShadowingSceneFinder, clock: Clock): GetRuleShadowing =>
        new GetRuleShadowing(scenes, clock),
      inject: [ShadowingSceneFinder, CLOCK],
    },
    {
      provide: GetRuleHistory,
      useFactory: (history: RuleHistoryReader): GetRuleHistory => new GetRuleHistory(history),
      inject: [RuleHistoryReader],
    },
  ],
})
export class PricingRuleModule {
  constructor(constraints: ConstraintProblems) {
    constraints.register(PRICING_RULE_CONSTRAINT_PROBLEMS);
  }
}
