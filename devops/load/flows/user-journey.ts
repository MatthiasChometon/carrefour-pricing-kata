import { browseRules } from './browse-rules.ts';
import { editDraftRule } from './edit-draft-rule.ts';
import { quoteBasket } from './quote-basket.ts';
import { readReports } from './read-reports.ts';

/**
 * One iteration = one screen of the back office, in the proportions expected of a working day:
 * the basket simulator first, then the rule list, the reports, and a few writes.
 */
const MIX: readonly (readonly [number, (token: string) => void])[] = [
  [0.45, quoteBasket],
  [0.3, browseRules],
  [0.17, readReports],
  [0.08, editDraftRule],
];

export const userJourney = (token: string): void => {
  let draw = Math.random();
  for (const [weight, flow] of MIX) {
    if (draw < weight) {
      flow(token);
      return;
    }
    draw -= weight;
  }
  quoteBasket(token);
};
