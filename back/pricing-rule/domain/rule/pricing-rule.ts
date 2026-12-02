import type { Discount } from '../discount/discount.ts';
import { changedFieldsOf } from '../editing/changed-fields.ts';
import { PricingRuleFrozenError } from '../editing/pricing-rule-frozen.error.ts';
import type { PricingRuleChange } from '../editing/pricing-rule-change.type.ts';
import type { PricingRulePatch } from '../editing/pricing-rule-patch.type.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';
import type { PricingRuleEvent } from '../events/pricing-rule-event.type.ts';
import { PricingRuleNotDeletableError } from '../pricing-rule-not-deletable.error.ts';
import type { Priority } from '../ranking/priority.ts';
import type { RuleTarget } from '../scope/rule-target.ts';
import type { ValidityPeriod } from '../scope/validity-period.ts';
import type { WeeklySchedule } from '../scope/weekly-schedule.ts';
import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import { InvalidStatusTransitionError } from '../status/invalid-status-transition.error.ts';
import { PricingRuleExpiredError } from '../status/pricing-rule-expired.error.ts';
import {
  allowedSourcesOf,
  frozenChangesOf,
  type TargetStatus,
} from '../status/pricing-rule-lifecycle.ts';
import type { PricingRuleStatus } from '../status/pricing-rule-status.ts';
import { PRICING_RULE_DEFAULTS } from './definition/pricing-rule-defaults.ts';
import { PricingRuleDefinition } from './definition/pricing-rule-definition.ts';
import type { NewPricingRuleInput } from './definition/pricing-rule-definition-input.type.ts';
import { InvalidPricingRuleError } from './violations/invalid-pricing-rule.error.ts';
import type { PricingRuleSnapshot } from './pricing-rule-snapshot.type.ts';

/** Instants stamped by the store, kept as epoch milliseconds so that no `Date` is ever shared. */
type StoredInstants = {
  readonly activatedAt: number | undefined;
  readonly archivedAt: number | undefined;
  readonly createdAt: number | undefined;
  readonly updatedAt: number | undefined;
};

const NOT_STORED: StoredInstants = {
  activatedAt: undefined,
  archivedAt: undefined,
  createdAt: undefined,
  updatedAt: undefined,
};

const msOf = (date: Date | undefined): number | undefined => date?.getTime();

const dateOf = (ms: number | undefined): Date | undefined =>
  ms === undefined ? undefined : new Date(ms);

/**
 * Aggregate root: a discount, what it targets and when it applies, plus its lifecycle
 * (draft → active → archived). Every change goes through a method that checks the invariants and
 * records an event; the repository only stores what the aggregate decided.
 *
 * `version` is the version the rule was read at: the repository writes the rule only if it is
 * still there (optimistic locking) and bumps it. The instants (`createdAt`, `updatedAt`,
 * `activatedAt`, `archivedAt`) are not decided here: the store stamps them with the time of the
 * writing transaction, and the aggregate gets them back when it is read again.
 */
export class PricingRule {
  private readonly events: PricingRuleEvent[] = [];

  private constructor(
    readonly id: number,
    private definition: PricingRuleDefinition,
    private currentStatus: PricingRuleStatus,
    readonly version: number,
    private readonly stored: StoredInstants,
  ) {}

  /** A new draft: it applies to nothing until it is activated. Not stored yet: no instant. */
  static create(id: number, input: NewPricingRuleInput, now: Date): PricingRule {
    const definition = PricingRuleDefinition.of({ ...PRICING_RULE_DEFAULTS, ...input });
    const rule = new PricingRule(id, definition, 'draft', 1, NOT_STORED);
    rule.record({
      type: 'PricingRuleCreated',
      ruleId: id,
      occurredAt: new Date(now.getTime()),
      kind: definition.discount.kind,
    });
    return rule;
  }

  /** A rule as stored: trusted, not validated again (the table constraints hold the same rules). */
  static reconstitute(snapshot: PricingRuleSnapshot): PricingRule {
    return new PricingRule(
      snapshot.id,
      PricingRuleDefinition.restore(snapshot),
      snapshot.status,
      snapshot.version,
      {
        activatedAt: msOf(snapshot.activatedAt),
        archivedAt: msOf(snapshot.archivedAt),
        createdAt: msOf(snapshot.createdAt),
        updatedAt: msOf(snapshot.updatedAt),
      },
    );
  }

  get name(): string {
    return this.definition.name.value;
  }

  get description(): string | undefined {
    return this.definition.description.value;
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
    return this.currentStatus;
  }

  /**
   * Applies a partial update read at `patch.version` and returns the fields it really changed. In
   * this order: an archived rule never changes, the patch must be based on the current version,
   * an active rule only lets its wording, priority and end of validity change, whatever the new
   * values (and never to an end already past), then the merged definition is checked like a new
   * one. A patch that changes nothing (an echo of the stored rule) records no event: there is
   * nothing to write.
   */
  patch({ version, ...changes }: PricingRulePatch, now: Date): PricingRuleChange[] {
    if (this.status === 'archived') {
      throw new ArchivedRuleImmutableError(this.id);
    }
    this.assertVersion(version);
    const merged = { ...this.definition.toInput(), ...changes };
    if (this.status === 'active') {
      const unchecked = PricingRuleDefinition.unchecked(merged);
      this.assertActiveRuleChanges(
        changedFieldsOf(this.definition, unchecked),
        unchecked.validity,
        now,
      );
    }
    const candidate = PricingRuleDefinition.of(merged);
    const changedFields = changedFieldsOf(this.definition, candidate);
    if (changedFields.length === 0) {
      return changedFields;
    }
    this.definition = candidate;
    this.record({
      type: 'PricingRuleUpdated',
      ruleId: this.id,
      occurredAt: new Date(now.getTime()),
      changedFields,
    });
    return changedFields;
  }

  /** draft → active, read at `expectedVersion`; a rule whose period is over cannot start. */
  activate(expectedVersion: number, now: Date): void {
    this.assertTransition('active', expectedVersion);
    if (this.validity.hasEndedAt(now)) {
      throw new PricingRuleExpiredError(this.id, this.validity);
    }
    this.currentStatus = 'active';
    this.record({
      type: 'PricingRuleActivated',
      ruleId: this.id,
      occurredAt: new Date(now.getTime()),
    });
  }

  /** draft or active → archived, read at `expectedVersion`. Final: nothing leaves archived. */
  archive(expectedVersion: number, now: Date): void {
    this.assertTransition('archived', expectedVersion);
    this.currentStatus = 'archived';
    this.record({
      type: 'PricingRuleArchived',
      ruleId: this.id,
      occurredAt: new Date(now.getTime()),
    });
  }

  /**
   * Only a draft can be deleted: anything else is archived, so that history keeps its meaning.
   * Whether a sale refers to the draft is known by the store only, which checks it again.
   */
  delete(now: Date): void {
    if (this.status !== 'draft') {
      throw new PricingRuleNotDeletableError(this.id);
    }
    this.record({
      type: 'PricingRuleDeleted',
      ruleId: this.id,
      occurredAt: new Date(now.getTime()),
    });
  }

  /** The events recorded since the last call, oldest first; the aggregate forgets them. */
  pullEvents(): PricingRuleEvent[] {
    return this.events.splice(0);
  }

  /** Plain data, with fresh copies of every date and list: nothing in it is shared. */
  toSnapshot(): PricingRuleSnapshot {
    const plain = this.definition.toInput();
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
      status: this.status,
      version: this.version,
      activatedAt: dateOf(this.stored.activatedAt),
      archivedAt: dateOf(this.stored.archivedAt),
      createdAt: dateOf(this.stored.createdAt),
      updatedAt: dateOf(this.stored.updatedAt),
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
    validity: ValidityPeriod,
    now: Date,
  ): void {
    const frozen = frozenChangesOf('active', changedFields);
    if (frozen.length > 0) {
      throw new PricingRuleFrozenError(this.id, frozen);
    }
    if (changedFields.includes('validUntil') && validity.hasEndedAt(now)) {
      throw new InvalidPricingRuleError('validity_end_past');
    }
  }

  private record(event: PricingRuleEvent): void {
    this.events.push(event);
  }
}
