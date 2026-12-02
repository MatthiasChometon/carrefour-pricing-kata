import type { PricingRulePage } from '../domain/listing/pricing-rule-page.type.ts';
import type { PricingRuleQuery } from '../domain/listing/pricing-rule-query.type.ts';
import { PricingRuleRepository } from '../domain/pricing-rule-repository.ts';
import { PricingRule } from '../domain/rule/pricing-rule.ts';
import type { PricingRuleSnapshot } from '../domain/rule/pricing-rule-snapshot.type.ts';

type Interference = PricingRuleSnapshot | { deletedId: number };

/**
 * Keeps snapshots in a map, like the table keeps rows: it reconstitutes on read and stores
 * `toSnapshot()` on write, under the same guards as the SQL (version, never rewrite an archived
 * rule, never delete a used or non-draft one). It records the actor of each write. Only the
 * filters the use cases rely on are modelled (status); the SQL filters are covered by the
 * repository integration tests. `usedRuleIds` stands for the rules some sale line refers to.
 */
export class InMemoryPricingRuleRepository extends PricingRuleRepository {
  readonly actors: string[] = [];
  readonly usedRuleIds = new Set<number>();
  private readonly snapshots = new Map<number, PricingRuleSnapshot>();
  private lastId = 0;
  private interference: Interference | undefined;

  constructor(snapshots: PricingRuleSnapshot[] = []) {
    super();
    snapshots.forEach((snapshot) => {
      this.snapshots.set(snapshot.id, snapshot);
      this.lastId = Math.max(this.lastId, snapshot.id);
    });
  }

  nextId(): Promise<number> {
    this.lastId += 1;
    return Promise.resolve(this.lastId);
  }

  findById(id: number): Promise<PricingRule | undefined> {
    const snapshot = this.snapshots.get(id);
    return Promise.resolve(snapshot === undefined ? undefined : PricingRule.reconstitute(snapshot));
  }

  /** Filters on the status only and sorts by priority: the SQL ordering is the adapter's. */
  list({ status, page, pageSize }: PricingRuleQuery): Promise<PricingRulePage> {
    const matching = [...this.snapshots.values()]
      .filter((snapshot) => status === undefined || snapshot.status === status)
      .sort((left, right) => right.priority - left.priority || left.id - right.id);
    const items = matching
      .slice((page - 1) * pageSize, page * pageSize)
      .map((snapshot) => PricingRule.reconstitute(snapshot));
    return Promise.resolve({ items, page, pageSize, total: matching.length });
  }

  add(rule: PricingRule, actor: string): Promise<PricingRule> {
    return Promise.resolve(this.store(rule.toSnapshot(), actor));
  }

  save(rule: PricingRule, actor: string): Promise<PricingRule | undefined> {
    this.runInterference();
    const snapshot = rule.toSnapshot();
    const stored = this.snapshots.get(snapshot.id);
    if (stored?.version !== snapshot.version || stored.status === 'archived') {
      return Promise.resolve(undefined);
    }
    return Promise.resolve(this.store({ ...snapshot, version: snapshot.version + 1 }, actor));
  }

  delete(rule: PricingRule, actor: string): Promise<boolean> {
    this.runInterference();
    const stored = this.snapshots.get(rule.id);
    if (
      stored?.version !== rule.version ||
      stored.status !== 'draft' ||
      this.usedRuleIds.has(rule.id)
    ) {
      return Promise.resolve(false);
    }
    this.snapshots.delete(rule.id);
    this.actors.push(actor);
    return Promise.resolve(true);
  }

  /** Simulates another user changing or deleting a rule between the read and the write. */
  overwriteBeforeNextWrite(interference: Interference): void {
    this.interference = interference;
  }

  private runInterference(): void {
    const interference = this.interference;
    this.interference = undefined;
    if (interference === undefined) {
      return;
    }
    if ('deletedId' in interference) {
      this.snapshots.delete(interference.deletedId);
    } else {
      this.snapshots.set(interference.id, interference);
    }
  }

  private store(snapshot: PricingRuleSnapshot, actor: string): PricingRule {
    this.snapshots.set(snapshot.id, snapshot);
    this.actors.push(actor);
    return PricingRule.reconstitute(snapshot);
  }
}
