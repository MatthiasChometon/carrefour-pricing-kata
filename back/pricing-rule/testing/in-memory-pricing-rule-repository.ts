import type { PricingRuleDefinition } from '../domain/rule/pricing-rule-definition.type.ts';
import type { PricingRulePage } from '../domain/listing/pricing-rule-page.type.ts';
import type { PricingRuleQuery } from '../domain/listing/pricing-rule-query.type.ts';
import { PricingRuleRepository } from '../domain/pricing-rule-repository.ts';
import type { PricingRule } from '../domain/rule/pricing-rule.type.ts';
import type { StatusChange } from '../domain/status/status-change.type.ts';
import { TEST_NOW } from './test-clock.ts';

/**
 * Keeps rules in a map and records the actor of each write. Only the filters the use cases rely
 * on are modelled (status); the SQL filters are covered by the repository integration tests.
 * `usedRuleIds` stands for the rules some sale line refers to.
 */
export class InMemoryPricingRuleRepository extends PricingRuleRepository {
  readonly actors: string[] = [];
  readonly usedRuleIds = new Set<number>();
  private readonly rules = new Map<number, PricingRule>();
  private nextId = 1;
  private interference: (() => void) | undefined;

  constructor(rules: PricingRule[] = []) {
    super();
    rules.forEach((rule) => {
      this.rules.set(rule.id, rule);
      this.nextId = Math.max(this.nextId, rule.id + 1);
    });
  }

  create(definition: PricingRuleDefinition, actor: string): Promise<PricingRule> {
    const rule: PricingRule = {
      ...definition,
      id: this.nextId++,
      status: 'draft',
      version: 1,
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    };
    return Promise.resolve(this.store(rule, actor));
  }

  findById(id: number): Promise<PricingRule | undefined> {
    return Promise.resolve(this.rules.get(id));
  }

  /** Filters on the status only and sorts by priority: the SQL ordering is the adapter's. */
  list({ status, page, pageSize }: PricingRuleQuery): Promise<PricingRulePage> {
    const matching = [...this.rules.values()]
      .filter((rule) => status === undefined || rule.status === status)
      .sort((left, right) => right.priority - left.priority || left.id - right.id);
    const items = matching.slice((page - 1) * pageSize, page * pageSize);
    return Promise.resolve({ items, page, pageSize, total: matching.length });
  }

  update(
    id: number,
    expectedVersion: number,
    definition: PricingRuleDefinition,
    actor: string,
  ): Promise<PricingRule | undefined> {
    this.runInterference();
    const rule = this.rules.get(id);
    if (rule?.version !== expectedVersion || rule.status === 'archived') {
      return Promise.resolve(undefined);
    }
    return Promise.resolve(
      this.store({ ...rule, ...definition, version: rule.version + 1 }, actor),
    );
  }

  changeStatus(
    { id, expectedVersion, to, from }: StatusChange,
    actor: string,
  ): Promise<PricingRule | undefined> {
    this.runInterference();
    const rule = this.rules.get(id);
    if (rule?.version !== expectedVersion || !from.includes(rule.status)) {
      return Promise.resolve(undefined);
    }
    return Promise.resolve(this.store({ ...rule, status: to, version: rule.version + 1 }, actor));
  }

  deleteUnusedDraft(id: number, actor: string): Promise<boolean> {
    const rule = this.rules.get(id);
    if (rule?.status !== 'draft' || this.usedRuleIds.has(id)) {
      return Promise.resolve(false);
    }
    this.rules.delete(id);
    this.actors.push(actor);
    return Promise.resolve(true);
  }

  /** Simulates another user changing `rule` between the read and the write of a use case. */
  overwriteBeforeNextWrite(rule: PricingRule | { deletedId: number }): void {
    this.interference = (): void => {
      if ('deletedId' in rule) {
        this.rules.delete(rule.deletedId);
      } else {
        this.rules.set(rule.id, rule);
      }
    };
  }

  private runInterference(): void {
    this.interference?.();
    this.interference = undefined;
  }

  private store(rule: PricingRule, actor: string): PricingRule {
    this.rules.set(rule.id, rule);
    this.actors.push(actor);
    return rule;
  }
}
