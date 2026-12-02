import { discountOf, restoreDiscount } from '../../discount/discount-of.ts';
import type { Discount } from '../../discount/discount.ts';
import { Priority } from '../../ranking/priority.ts';
import { RuleTarget } from '../../scope/rule-target.ts';
import type { RuleTargetValue } from '../../scope/rule-target-value.type.ts';
import { ValidityPeriod } from '../../scope/validity-period.ts';
import { WeeklySchedule } from '../../scope/weekly-schedule.ts';
import type { PricingRuleDefinitionInput } from './pricing-rule-definition-input.type.ts';
import { RuleDescription } from './rule-description.ts';
import { RuleName } from './rule-name.ts';

type Parts = {
  readonly name: RuleName;
  readonly description: RuleDescription;
  readonly discount: Discount;
  readonly target: RuleTarget;
  readonly segmentCode: string | undefined;
  readonly validity: ValidityPeriod;
  readonly priority: Priority;
  readonly stackable: boolean;
  readonly schedule: WeeklySchedule;
};

/** A definition as stored: plain data, trusted. */
export type StoredDefinition = Omit<PricingRuleDefinitionInput, 'target'> & {
  readonly target: RuleTargetValue;
};

/**
 * Value object: everything a pricing manager edits, made of value objects only. `of` is the
 * single gate to a valid definition: every invariant of a rule is checked there, through the
 * factories of its parts, in a fixed order (the first broken rule is the one reported).
 */
export class PricingRuleDefinition {
  private constructor(private readonly parts: Parts) {}

  static of(input: PricingRuleDefinitionInput): PricingRuleDefinition {
    const validity = ValidityPeriod.of(input.validFrom, input.validUntil);
    const priority = Priority.of(input.priority);
    return new PricingRuleDefinition({
      name: RuleName.of(input.name),
      description: RuleDescription.of(input.description),
      discount: discountOf(input.discount),
      target: RuleTarget.of(input.target),
      segmentCode: input.segmentCode,
      validity,
      priority,
      stackable: input.stackable,
      schedule: WeeklySchedule.of(input.windows),
    });
  }

  /**
   * Client data not checked yet, built only to find which fields a patch changes before it is
   * validated: an active rule refuses a change of a frozen field whatever its value.
   */
  static unchecked(input: PricingRuleDefinitionInput): PricingRuleDefinition {
    return PricingRuleDefinition.restore({
      ...input,
      target: RuleTarget.unchecked(input.target).toValue(),
    });
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore(stored: StoredDefinition): PricingRuleDefinition {
    return new PricingRuleDefinition({
      name: RuleName.restore(stored.name),
      description: RuleDescription.restore(stored.description),
      discount: restoreDiscount(stored.discount),
      target: RuleTarget.restore(stored.target),
      segmentCode: stored.segmentCode,
      validity: ValidityPeriod.restore(stored.validFrom, stored.validUntil),
      priority: Priority.restore(stored.priority),
      stackable: stored.stackable,
      schedule: WeeklySchedule.restore(stored.windows),
    });
  }

  get name(): RuleName {
    return this.parts.name;
  }

  get description(): RuleDescription {
    return this.parts.description;
  }

  get discount(): Discount {
    return this.parts.discount;
  }

  get target(): RuleTarget {
    return this.parts.target;
  }

  get segmentCode(): string | undefined {
    return this.parts.segmentCode;
  }

  get validity(): ValidityPeriod {
    return this.parts.validity;
  }

  get priority(): Priority {
    return this.parts.priority;
  }

  get stackable(): boolean {
    return this.parts.stackable;
  }

  get schedule(): WeeklySchedule {
    return this.parts.schedule;
  }

  /** Back to plain data, the shape a patch is merged into. */
  toInput(): PricingRuleDefinitionInput {
    return {
      name: this.name.value,
      description: this.description.value,
      discount: this.discount.toValue(),
      target: this.target.toInput(),
      segmentCode: this.segmentCode,
      validFrom: this.validity.validFrom,
      validUntil: this.validity.validUntil,
      priority: this.priority.value,
      stackable: this.stackable,
      windows: this.schedule.toValue(),
    };
  }
}
