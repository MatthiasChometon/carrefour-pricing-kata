import type { Clock } from '../../../shared/domain/clock.type.ts';
import { PricingRuleNotFoundError } from '../pricing-rule-not-found.error.ts';
import type { RuleShadowing } from './rule-shadowing.type.ts';
import type { ShadowingSceneFinder } from './scene/shadowing-scene-finder.ts';
import { shadowingOf } from './shadowing-of.ts';

/** The active rules that can keep a rule off a line, from now on (ADR 0028). Never blocks. */
export class GetRuleShadowing {
  constructor(
    private readonly scenes: ShadowingSceneFinder,
    private readonly clock: Clock,
  ) {}

  async execute(id: number): Promise<RuleShadowing> {
    const now = this.clock();
    const scene = await this.scenes.find(id, now);
    if (scene === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    return shadowingOf(scene.subject, scene.candidates, now);
  }
}
