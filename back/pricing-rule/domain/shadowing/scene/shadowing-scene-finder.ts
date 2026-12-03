import type { ShadowingScene } from './shadowing-scene.type.ts';

/**
 * Reads a rule and the active rules on its category (its own, or its product's) still valid at
 * `now`, each with the products it reaches; `undefined` when the rule does not exist. One call
 * per rule, whatever the number of rules.
 */
export abstract class ShadowingSceneFinder {
  abstract find(ruleId: number, now: Date): Promise<ShadowingScene | undefined>;
}
