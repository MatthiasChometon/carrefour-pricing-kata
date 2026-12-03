import type { RuleField } from '../values/rule-form.schema';

/** The checked field each named input edits; the inputs of no checked field are absent. */
const FIELD_OF_INPUT: Readonly<Partial<Record<string, RuleField>>> = {
  name: 'name',
  description: 'description',
  percentageOff: 'percentageOff',
  amountOff: 'amountOff',
  buyQuantity: 'buyQuantity',
  getQuantity: 'getQuantity',
  categoryId: 'categoryId',
  segmentCode: 'segmentCode',
  validFrom: 'validFrom',
  validUntil: 'validUntil',
  priority: 'priority',
  windowWeekday: 'windows',
  windowStartsAt: 'windows',
  windowEndsAt: 'windows',
};

/** The field a change event edited, from the name of the control it came from. */
export const editedField = (target: EventTarget): RuleField | undefined =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLTextAreaElement
    ? FIELD_OF_INPUT[target.name]
    : undefined;
