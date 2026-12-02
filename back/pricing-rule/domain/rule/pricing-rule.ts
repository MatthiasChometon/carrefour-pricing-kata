import type { Discount } from '../discount/discount.ts';
import { restoreDiscount } from '../discount/discount-of.ts';
import { changedFieldsOf } from '../editing/changed-fields.ts';
import { PricingRuleExpiredError } from '../editing/pricing-rule-expired.error.ts';
import { PricingRuleFrozenError } from '../editing/pricing-rule-frozen.error.ts';
import type { PricingRuleChange } from '../editing/pricing-rule-change.type.ts';
import type { PricingRulePatch } from '../editing/pricing-rule-patch.type.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';
import type { PricingRuleEvent } from '../events/pricing-rule-event.type.ts';
import { PricingRuleNotDeletableError } from '../pricing-rule-not-deletable.error.ts';
import { Priority } from '../ranking/priority.ts';
import { RuleTarget } from '../scope/rule-target.ts';
import { ValidityPeriod } from '../scope/validity-period.ts';
import { WeeklySchedule } from '../scope/weekly-schedule.ts';
import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import { InvalidStatusTransitionError } from '../status/invalid-status-transition.error.ts';
import {
  allowedSourcesOf,
  frozenChangesOf,
  type TargetStatus,
} from '../status/pricing-rule-lifecycle.ts';
import type { PricingRuleStatus } from '../status/pricing-rule-status.ts';
import { PRICING_RULE_DEFAULTS } from './definition/pricing-rule-defaults.ts';
import {
  definePricingRule,
  definitionInputOf,
  type PricingRuleDefinition,
} from './definition/pricing-rule-definition.ts';
import type { NewPricingRuleInput } from './definition/pricing-rule-definition-input.type.ts';
import { InvalidPricingRuleError } from './violations/invalid-pricing-rule.error.ts';
import type { PricingRuleSnapshot } from './pricing-rule-snapshot.type.ts';

type Lifecycle = {
  status: PricingRuleStatus;
  version: number;
  activatedAt: Date | undefined;
  archivedAt: Date | undefined;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Aggregate root: a discount, what it targets and when it applies, plus its lifecycle
 * (draft → active → archived). Every change goes through a method that checks the invariants and
 * records an event; the repository only stores what the aggregate decided.
 *
 * `version` is the version the rule was read at: the repository writes the rule only if it is
 * still there (optimistic locking) and bumps it.
 */
export class PricingRule {
  private readonly events: PricingRuleEvent[] = [];

  private constructor(
    readonly id: number,
    private definition: PricingRuleDefinition,
    private lifecycle: Lifecycle,
  ) {}

  /** A new draft: it applies to nothing until it is activated. */
  static create(id: number, input: NewPricingRuleInput, now: Date): PricingRule {
    const definition = definePricingRule({ ...PRICING_RULE_DEFAULTS, ...input });
    const rule = new PricingRule(id, definition, {
      status: 'draft',
      version: 1,
      activatedAt: undefined,
      archivedAt: undefined,
      createdAt: now,
      updatedAt: now,
    });
    rule.record({
      type: 'PricingRuleCreated',
      ruleId: id,
      occurredAt: now,
      kind: definition.discount.kind,
    });
    return rule;
  }

  /** A rule as stored: trusted, not validated again (the table constraints hold the same rules). */
  static reconstitute(snapshot: PricingRuleSnapshot): PricingRule {
    const { id, status, version, activatedAt, archivedAt, createdAt, updatedAt } = snapshot;
    return new PricingRule(
      id,
      {
        name: snapshot.name,
        description: snapshot.description,
        discount: restoreDiscount(snapshot.discount),
        target: RuleTarget.restore(snapshot.target),
        segmentCode: snapshot.segmentCode,
        validity: ValidityPeriod.restore(snapshot.validFrom, snapshot.validUntil),
        priority: Priority.restore(snapshot.priority),
        stackable: snapshot.stackable,
        schedule: WeeklySchedule.restore(snapshot.windows),
      },
      { status, version, activatedAt, archivedAt, createdAt, updatedAt },
    );
  }

  get name(): string {
    return this.definition.name;
  }

  get description(): string | undefined {
    return this.definition.description;
  }

  get discount(): Discount {
    return this.definition.discount;
  }

  get target(): RuleTarget {
    return this.definition.target;
  }

  get segmentCode(): string | undefined {
    return this.definition.segmentCode;
  }

  get validity(): ValidityPeriod {
    return this.definition.validity;
  }

  get priority(): Priority {
    return this.definition.priority;
  }

  get stackable(): boolean {
    return this.definition.stackable;
  }

  get schedule(): WeeklySchedule {
    return this.definition.schedule;
  }

  get status(): PricingRuleStatus {
    return this.lifecycle.status;
  }

  get version(): number {
    return this.lifecycle.version;
  }

  /**
   * Applies a partial update read at `patch.version`. In this order: an archived rule never
   * changes, the patch must be based on the current version, an active rule only lets its
   * wording, priority and end of validity change (and never to an end already past), then the
   * merged definition is checked like a new one.
   */
  patch({ version, ...changes }: PricingRulePatch, now: Date): void {
    if (this.status === 'archived') {
      throw new ArchivedRuleImmutableError(this.id);
    }
    this.assertVersion(version);
    const stored = definitionInputOf(this.definition);
    const changedFields = changedFieldsOf(stored, { version, ...changes });
    if (this.status === 'active') {
      this.assertActiveRuleChanges(changedFields, changes.validUntil, now);
    }
    this.definition = definePricingRule({ ...stored, ...changes });
    this.lifecycle = { ...this.lifecycle, updatedAt: now };
    this.record({ type: 'PricingRuleUpdated', ruleId: this.id, occurredAt: now, changedFields });
  }

  /** draft → active, read at `expectedVersion`; a rule whose period is over cannot start. */
  activate(expectedVersion: number, now: Date): void {
    this.assertTransition('active', expectedVersion);
    const { validUntil } = this.validity;
    if (validUntil !== undefined && this.validity.hasEndedAt(now)) {
      throw new PricingRuleExpiredError(this.id, validUntil);
    }
    this.lifecycle = { ...this.lifecycle, status: 'active', activatedAt: now, updatedAt: now };
    this.record({ type: 'PricingRuleActivated', ruleId: this.id, occurredAt: now });
  }

  /** draft or active → archived, read at `expectedVersion`. Final: nothing leaves archived. */
  archive(expectedVersion: number, now: Date): void {
    this.assertTransition('archived', expectedVersion);
    this.lifecycle = { ...this.lifecycle, status: 'archived', archivedAt: now, updatedAt: now };
    this.record({ type: 'PricingRuleArchived', ruleId: this.id, occurredAt: now });
  }

  /**
   * Only a draft can be deleted: anything else is archived, so that history keeps its meaning.
   * Whether a sale refers to the draft is known by the store only, which checks it again.
   */
  delete(now: Date): void {
    if (this.status !== 'draft') {
      throw new PricingRuleNotDeletableError(this.id);
    }
    this.record({ type: 'PricingRuleDeleted', ruleId: this.id, occurredAt: now });
  }

  /** The events recorded since the last call, oldest first; the aggregate forgets them. */
  pullEvents(): PricingRuleEvent[] {
    return this.events.splice(0);
  }

  toSnapshot(): PricingRuleSnapshot {
    const { status, version, activatedAt, archivedAt, createdAt, updatedAt } = this.lifecycle;
    const plain = definitionInputOf(this.definition);
    return {
      id: this.id,
      name: plain.name,
      description: plain.description,
      discount: plain.discount,
      target: this.target.toValue(),
      segmentCode: plain.segmentCode,
      validFrom: plain.validFrom,
      validUntil: plain.validUntil,
      priority: plain.priority,
      stackable: plain.stackable,
      windows: plain.windows,
      status,
      version,
      activatedAt,
      archivedAt,
      createdAt,
      updatedAt,
    };
  }

  private assertVersion(expectedVersion: number): void {
    if (this.version !== expectedVersion) {
      throw new StaleVersionError(this.id, expectedVersion);
    }
  }

  /** The lifecycle first, then the version the client read (same order as a patch). */
  private assertTransition(to: TargetStatus, expectedVersion: number): void {
    if (!allowedSourcesOf(to).includes(this.status)) {
      throw new InvalidStatusTransitionError(this.id, this.status, to);
    }
    this.assertVersion(expectedVersion);
  }

  /** An unchanged end of validity, even already past, is left alone. */
  private assertActiveRuleChanges(
    changedFields: readonly PricingRuleChange[],
    validUntil: Date | undefined,
    now: Date,
  ): void {
    const frozen = frozenChangesOf('active', changedFields);
    if (frozen.length > 0) {
      throw new PricingRuleFrozenError(this.id, frozen);
    }
    if (
      changedFields.includes('validUntil') &&
      validUntil !== undefined &&
      validUntil.getTime() <= now.getTime()
    ) {
      throw new InvalidPricingRuleError('validity_end_past');
    }
  }

  private record(event: PricingRuleEvent): void {
    this.events.push(event);
  }
}
