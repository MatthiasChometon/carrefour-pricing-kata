import { z } from 'zod';
import { eurosToCents } from '@/shared/format/money';
import { parisWallTimeToInstant } from '@/shared/format/paris-time';
import type { RuleFormValues } from './rule-form-values';

/*
 * The client-side mirror of the API's validation (back/pricing-rule/domain + DTOs): same limits,
 * same rounding tolerance, same window rules, so a refused form is refused before the round trip.
 * The API still validates everything; its answer is mapped back onto the same fields.
 */

const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_PERCENTAGE = 100;
const FLOAT_TOLERANCE = 1e-9;
const MAX_PRIORITY = 1000;
const MAX_CATEGORY_ID = 32_767;
const MAX_TIME_WINDOWS = 50;
const TIME_OF_DAY = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;
const WHOLE_NUMBER = /^\d+$/;
const DECIMAL_NUMBER = /^\d+(?:[.,]\d+)?$/;
const WEEKDAY = /^[1-7]$/;

/** Every reason a field can be refused, each with one translated message (RuleForm.errors). */
export const RULE_FIELD_ERRORS = [
  'nameBlank',
  'nameTooLong',
  'descriptionTooLong',
  'percentageInvalid',
  'percentageOutOfRange',
  'percentageTooPrecise',
  'amountInvalid',
  'amountNotPositive',
  'quantityBelowOne',
  'productRequired',
  'categoryRequired',
  'targetInvalid',
  'segmentUnknown',
  'productUnknown',
  'categoryUnknown',
  'validFromInvalid',
  'validUntilInvalid',
  'periodReversed',
  'validityEndPast',
  'priorityOutOfRange',
  'windowWeekdayInvalid',
  'windowTimeInvalid',
  'windowReversed',
  'windowsOverlap',
  'tooManyWindows',
  'invalidValue',
] as const;

export type RuleFieldError = (typeof RULE_FIELD_ERRORS)[number];

/** The form fields an error can point at. */
export type RuleField =
  | 'name'
  | 'description'
  | 'percentageOff'
  | 'amountOff'
  | 'buyQuantity'
  | 'getQuantity'
  | 'productId'
  | 'categoryId'
  | 'segmentCode'
  | 'validFrom'
  | 'validUntil'
  | 'priority'
  | 'windows';

export type RuleFieldErrors = Partial<Record<RuleField, RuleFieldError>>;

export type RuleDiscount =
  | { kind: 'percentage'; percentageOff: number }
  | { kind: 'fixed_amount'; amountOffCents: number }
  | { kind: 'buy_x_get_y'; buyQuantity: number; getQuantity: number };

export type RuleTarget = { productId: number } | { categoryId: number };

export type RuleWindow = { isoWeekday: number; startsAt: string; endsAt: string };

/** A valid rule, in API units: cents, instants, numbers. */
export type RuleInput = {
  name: string;
  description: string | null;
  discount: RuleDiscount;
  target: RuleTarget;
  segmentCode: string | null;
  validFrom: Date;
  validUntil: Date | null;
  priority: number;
  stackable: boolean;
  timeWindows: RuleWindow[];
};

const codePoints = (text: string): number => Array.from(text).length;

const instant = (error: RuleFieldError): z.ZodType<Date, string> =>
  z.string().transform((wallTime, context) => {
    const parsed = parisWallTimeToInstant(wallTime);
    if (parsed === undefined) {
      context.addIssue({ code: 'custom', message: error });
      return z.NEVER;
    }
    return parsed;
  });

/** A blank end means an open-ended rule. */
const optionalInstant = (error: RuleFieldError): z.ZodType<Date | null, string> =>
  z.string().transform((wallTime, context) => {
    if (wallTime === '') {
      return null;
    }
    const parsed = instant(error).safeParse(wallTime);
    if (!parsed.success) {
      context.addIssue({ code: 'custom', message: error });
      return z.NEVER;
    }
    return parsed.data;
  });

const percentage = z
  .string()
  .trim()
  .regex(DECIMAL_NUMBER, 'percentageInvalid')
  .transform((typed) => Number(typed.replace(',', '.')))
  .refine((value) => value > 0 && value <= MAX_PERCENTAGE, 'percentageOutOfRange')
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) <= FLOAT_TOLERANCE,
    'percentageTooPrecise',
  );

const amountInCents = z.string().transform((typed, context) => {
  const cents = eurosToCents(typed);
  if (cents === undefined) {
    context.addIssue({ code: 'custom', message: 'amountInvalid' });
    return z.NEVER;
  }
  if (cents < 1 || !Number.isSafeInteger(cents)) {
    context.addIssue({ code: 'custom', message: 'amountNotPositive' });
    return z.NEVER;
  }
  return cents;
});

const wholeAtLeast = (
  minimum: number,
  maximum: number,
  error: RuleFieldError,
): z.ZodType<number, string> =>
  z
    .string()
    .trim()
    .regex(WHOLE_NUMBER, error)
    .transform(Number)
    .refine((value) => value >= minimum && value <= maximum, error);

const quantity = wholeAtLeast(1, Number.MAX_SAFE_INTEGER, 'quantityBelowOne');

const discountSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('percentage'), percentageOff: percentage }),
  z.object({ kind: z.literal('fixed_amount'), amountOff: amountInCents }),
  z.object({ kind: z.literal('buy_x_get_y'), buyQuantity: quantity, getQuantity: quantity }),
]);

const targetSchema = z.discriminatedUnion('targetType', [
  z.object({
    targetType: z.literal('product'),
    productId: wholeAtLeast(1, Number.MAX_SAFE_INTEGER, 'productRequired'),
  }),
  z.object({
    targetType: z.literal('category'),
    categoryId: wholeAtLeast(1, MAX_CATEGORY_ID, 'categoryRequired'),
  }),
]);

const windowSchema = z.object({
  isoWeekday: z.string().regex(WEEKDAY, 'windowWeekdayInvalid').transform(Number),
  startsAt: z.string().trim().regex(TIME_OF_DAY, 'windowTimeInvalid'),
  endsAt: z.string().trim().regex(TIME_OF_DAY, 'windowTimeInvalid'),
});

const byWeekdayThenStart = (left: RuleWindow, right: RuleWindow): number =>
  left.isoWeekday - right.isoWeekday || left.startsAt.localeCompare(right.startsAt);

const overlaps = (windows: readonly RuleWindow[]): boolean => {
  const sorted = [...windows].sort(byWeekdayThenStart);
  return sorted.some((window, index) => {
    const previous = sorted[index - 1];
    return previous?.isoWeekday === window.isoWeekday && window.startsAt < previous.endsAt;
  });
};

const windowsSchema = z
  .array(windowSchema)
  .max(MAX_TIME_WINDOWS, 'tooManyWindows')
  .refine((windows) => windows.every((window) => window.endsAt > window.startsAt), 'windowReversed')
  .refine((windows) => !overlaps(windows), 'windowsOverlap');

const fieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'nameBlank')
    .refine((name) => codePoints(name) <= MAX_NAME_LENGTH, 'nameTooLong'),
  description: z
    .string()
    .trim()
    .refine(
      (description) => codePoints(description) <= MAX_DESCRIPTION_LENGTH,
      'descriptionTooLong',
    )
    .transform((description) => (description === '' ? null : description)),
  segmentCode: z.string().transform((code) => (code === '' ? null : code)),
  validFrom: instant('validFromInvalid'),
  validUntil: optionalInstant('validUntilInvalid'),
  priority: wholeAtLeast(0, MAX_PRIORITY, 'priorityOutOfRange'),
  stackable: z.boolean(),
  windows: windowsSchema,
});

export type RuleValidation =
  { success: true; data: RuleInput } | { success: false; errors: RuleFieldErrors };

const FIELDS: readonly string[] = [
  'name',
  'description',
  'percentageOff',
  'amountOff',
  'buyQuantity',
  'getQuantity',
  'productId',
  'categoryId',
  'segmentCode',
  'validFrom',
  'validUntil',
  'priority',
  'windows',
];

const isFieldError = (message: string): message is RuleFieldError =>
  (RULE_FIELD_ERRORS as readonly string[]).includes(message);

/** The first message of each field: one clear reason at a time, like the API answers. */
const collectErrors = (issues: readonly z.core.$ZodIssue[], errors: RuleFieldErrors): void => {
  for (const issue of issues) {
    const [field] = issue.path;
    if (typeof field === 'string' && FIELDS.includes(field)) {
      const key = field as RuleField;
      errors[key] ??= isFieldError(issue.message) ? issue.message : 'invalidValue';
    }
  }
};

const toTarget = (target: z.infer<typeof targetSchema>): RuleTarget =>
  target.targetType === 'product'
    ? { productId: target.productId }
    : { categoryId: target.categoryId };

const toDiscount = (discount: z.infer<typeof discountSchema>): RuleDiscount => {
  switch (discount.kind) {
    case 'percentage':
      return discount;
    case 'fixed_amount':
      return { kind: 'fixed_amount', amountOffCents: discount.amountOff };
    case 'buy_x_get_y':
      return discount;
  }
};

/** Validates the typed form; every field is checked, so all the mistakes show at once. */
export const validateRuleForm = (values: RuleFormValues): RuleValidation => {
  const fields = fieldsSchema.safeParse(values);
  const discount = discountSchema.safeParse(values);
  const target = targetSchema.safeParse(values);
  const errors: RuleFieldErrors = {};
  collectErrors(fields.error?.issues ?? [], errors);
  collectErrors(discount.error?.issues ?? [], errors);
  collectErrors(target.error?.issues ?? [], errors);
  const until = fields.data?.validUntil;
  if (fields.data && until && until.getTime() <= fields.data.validFrom.getTime()) {
    errors.validUntil ??= 'periodReversed';
  }
  if (!fields.success || !discount.success || !target.success || Object.keys(errors).length > 0) {
    return { success: false, errors };
  }
  const { windows, ...rest } = fields.data;
  return {
    success: true,
    data: {
      ...rest,
      discount: toDiscount(discount.data),
      target: toTarget(target.data),
      timeWindows: windows,
    },
  };
};
