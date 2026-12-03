import type { PricingRule } from '../../rule/pricing-rule.ts';
import type { TimeWindowValue } from '../../scope/time-window-value.type.ts';
import { weeklySlotsOf } from '../meeting/weekly-slots.ts';
import type { RuleReach } from '../scene/rule-reach.type.ts';

/**
 * `wider` is a candidate wherever `rule` is, from `now` on: on every product, for every customer
 * and at every instant `rule` can still apply to. Each dimension is checked on its own, so a rule
 * covered only by the union of several others is not reported as covered.
 */
export const coversEverywhere = (wider: RuleReach, rule: RuleReach, now: Date): boolean =>
  coversTarget(wider, rule) &&
  coversSegment(wider.rule, rule.rule) &&
  coversPeriod(wider.rule, rule.rule, now) &&
  coversSchedule(wider.rule, rule.rule);

const coversTarget = (wider: RuleReach, rule: RuleReach): boolean =>
  wider.rule.target.toValue().type === 'category'
    ? wider.categoryId === rule.categoryId
    : wider.rule.target.equals(rule.rule.target);

const coversSegment = (wider: PricingRule, rule: PricingRule): boolean =>
  wider.segmentCode === undefined || wider.segmentCode === rule.segmentCode;

/** From the later of `now` and the start of `rule`, to its end. */
const coversPeriod = (wider: PricingRule, rule: PricingRule, now: Date): boolean => {
  const fromMs = Math.max(now.getTime(), rule.validity.validFrom.getTime());
  const widerUntil = wider.validity.validUntil;
  const ruleUntil = rule.validity.validUntil;
  return (
    wider.validity.validFrom.getTime() <= fromMs &&
    (widerUntil === undefined ||
      (ruleUntil !== undefined && widerUntil.getTime() >= ruleUntil.getTime()))
  );
};

/** Every slot of `rule` lies within the windows of `wider` (sorted), adjacent windows joined. */
const coversSchedule = (wider: PricingRule, rule: PricingRule): boolean =>
  wider.schedule.windows.length === 0 ||
  weeklySlotsOf(rule.schedule).every((slot) => slotCovered(slot, wider.schedule.toValue()));

const slotCovered = (slot: TimeWindowValue, windows: readonly TimeWindowValue[]): boolean => {
  let coveredUntil = slot.startsAt;
  for (const window of windows) {
    if (
      window.isoWeekday === slot.isoWeekday &&
      window.startsAt <= coveredUntil &&
      window.endsAt > coveredUntil
    ) {
      coveredUntil = window.endsAt;
    }
  }
  return coveredUntil >= slot.endsAt;
};
