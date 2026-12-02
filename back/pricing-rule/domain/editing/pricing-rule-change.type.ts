import type { PricingRulePatch } from './pricing-rule-patch.type.ts';

/** A field a patch can change (the version only guards the write). */
export type PricingRuleChange = Exclude<keyof PricingRulePatch, 'version'>;
