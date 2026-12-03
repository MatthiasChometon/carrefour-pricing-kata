import type { ShadowingReason } from './shadowing-reason.ts';

/** An active rule that can keep the rule shadowed off a line they both apply to. */
export type ShadowingRule = {
  id: number;
  name: string;
  priority: number;
  stackable: boolean;
  reason: ShadowingReason;
  /** It does so on every line the rule shadowed can apply to, from now on. */
  everywhere: boolean;
};

/**
 * The active rules that can keep a rule off a line it applies to, highest priority first, then
 * by id. `fullyShadowed` is true only when one of them does so everywhere: the rule will never
 * apply while the active rules and the catalogue stay as they are (another stackable rule
 * activated, or a cheaper product, can change it). False does not prove it will apply somewhere:
 * rules that only together cover all of it, or amounts the prices decide, are reported one by one
 * instead.
 */
export type RuleShadowing = {
  fullyShadowed: boolean;
  shadowedBy: ShadowingRule[];
};
