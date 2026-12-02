import { z } from 'zod';
import type { CaptchaVerdict } from '../../../domain/captcha/captcha-verdict.type.ts';
import { readSuccessMismatches } from './read-success-mismatches.ts';
import { TURNSTILE_MISSING_ACTION, TURNSTILE_SERVER_ERROR_CODES } from './turnstile.constants.ts';

const siteverifyResponseSchema = z.object({
  success: z.boolean(),
  'error-codes': z.array(z.string()).default([]),
  hostname: z.string().optional(),
  action: z.string().optional(),
  metadata: z.object({ result_with_testing_key: z.boolean().optional() }).optional(),
});

/**
 * Reads a siteverify JSON body; anything unexpected is a failure of the check, never a pass. A
 * success without `action` from a real secret means the widget is set up without one: a
 * misconfiguration (503), not the visitor's fault.
 */
export const toCaptchaVerdict = (
  body: unknown,
  expectedHostnames: readonly string[],
): CaptchaVerdict => {
  const parsed = siteverifyResponseSchema.safeParse(body);
  if (!parsed.success) {
    return { outcome: 'unavailable', reason: 'unexpected siteverify response' };
  }
  const { success, 'error-codes': errorCodes, hostname, action, metadata } = parsed.data;
  if (success) {
    const fromTestingKey = metadata?.result_with_testing_key === true;
    if (action === undefined && !fromTestingKey) {
      return { outcome: 'unavailable', reason: TURNSTILE_MISSING_ACTION };
    }
    const mismatches = readSuccessMismatches(
      { hostname, action, fromTestingKey },
      expectedHostnames,
    );
    return mismatches.length === 0
      ? { outcome: 'passed' }
      : { outcome: 'rejected', reasons: mismatches };
  }
  const serverCodes = errorCodes.filter((code) => TURNSTILE_SERVER_ERROR_CODES.has(code));
  if (serverCodes.length > 0) {
    return { outcome: 'unavailable', reason: `siteverify error ${serverCodes.join(', ')}` };
  }
  return { outcome: 'rejected', reasons: errorCodes };
};
