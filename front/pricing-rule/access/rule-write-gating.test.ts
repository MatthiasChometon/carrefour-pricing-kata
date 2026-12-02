import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '@/shared/session/role';
import type { Session } from '@/shared/session/session';
import { saveRule } from '../form/saving/save-rule.action';
import { INITIAL_RULE_FORM_STATE } from '../form/saving/rule-form-state';
import { activateRule, archiveRule, deleteRule } from '../status/rule-status.actions';

const { getSession, callApiAsUser } = vi.hoisted(() => ({
  getSession: vi.fn<() => Promise<Session | undefined>>(),
  callApiAsUser: vi.fn(),
}));

vi.mock('@/shared/session/session', () => ({ getSession }));
vi.mock('@/shared/api/authenticated-client', () => ({ callApiAsUser }));

const signedInAs = (role: Role): void => {
  getSession.mockResolvedValue({
    userId: 'u-1',
    role,
    expiresAt: new Date('2026-12-02T12:00:00Z'),
    accessToken: 'token',
    email: 'someone@oneprice.example',
  });
};

const validForm = (): FormData => {
  const form = new FormData();
  for (const [name, value] of Object.entries({
    ruleId: '',
    name: 'Winter coffee',
    kind: 'percentage',
    percentageOff: '10',
    targetType: 'product',
    productId: '42',
    validFrom: '2026-12-01T00:00',
    priority: '10',
  })) {
    form.set(name, value);
  }
  return form;
};

describe('rule writes', () => {
  beforeEach(() => {
    getSession.mockReset();
    callApiAsUser.mockReset();
  });

  describe('as a data analyst', () => {
    beforeEach(() => {
      signedInAs('data_analyst');
    });

    it.each([
      ['activate', () => activateRule(7, 1)],
      ['archive', () => archiveRule(7, 1)],
      ['delete', () => deleteRule(7)],
    ])('refuses to %s without calling the API', async (_action, act) => {
      await expect(act()).resolves.toEqual({ ok: false, error: 'forbidden' });
      expect(callApiAsUser).not.toHaveBeenCalled();
    });

    it('refuses to save without calling the API', async () => {
      const state = await saveRule(INITIAL_RULE_FORM_STATE, validForm());

      expect(state).toMatchObject({ status: 'refused', formError: 'forbidden', attempt: 1 });
      expect(callApiAsUser).not.toHaveBeenCalled();
    });
  });

  it('refuses a signed-out caller too', async () => {
    getSession.mockResolvedValue(undefined);

    await expect(activateRule(7, 1)).resolves.toEqual({ ok: false, error: 'forbidden' });
    expect(callApiAsUser).not.toHaveBeenCalled();
  });

  describe('as a pricing manager', () => {
    beforeEach(() => {
      signedInAs('pricing_manager');
    });

    it('activates through the API', async () => {
      callApiAsUser.mockResolvedValue({ ok: true, data: { id: 7 } });

      await expect(activateRule(7, 3)).resolves.toEqual({ ok: true });
      expect(callApiAsUser).toHaveBeenCalledOnce();
    });

    it('turns a stale version into a conflict', async () => {
      callApiAsUser.mockResolvedValue({
        ok: false,
        problem: { status: 409, title: 'Conflict', detail: 'x', code: 'stale_version' },
      });

      await expect(archiveRule(7, 2)).resolves.toEqual({ ok: false, error: 'conflict' });
    });

    // A Server Action is a public endpoint: a forged call can send anything.
    it.each<[string, () => Promise<unknown>, string]>([
      ['activate an id of 0', () => activateRule(0, 1), 'notFound'],
      ['archive a decimal id', () => archiveRule(1.5, 1), 'notFound'],
      ['delete an id sent as text', () => deleteRule('7' as unknown as number), 'notFound'],
      ['delete an unsafe id', () => deleteRule(Number.MAX_SAFE_INTEGER + 1), 'notFound'],
      ['activate at version NaN', () => activateRule(7, Number.NaN), 'conflict'],
      ['archive at version 0', () => archiveRule(7, 0), 'conflict'],
      [
        'activate without a version',
        () => activateRule(7, undefined as unknown as number),
        'conflict',
      ],
    ])('refuses to %s without calling the API', async (_case, act, error) => {
      await expect(act()).resolves.toEqual({ ok: false, error });
      expect(callApiAsUser).not.toHaveBeenCalled();
    });

    it('saves a valid rule and hands back its id', async () => {
      callApiAsUser.mockResolvedValue({ ok: true, data: { id: 51 } });

      await expect(saveRule(INITIAL_RULE_FORM_STATE, validForm())).resolves.toEqual({
        status: 'saved',
        attempt: 1,
        ruleId: 51,
      });
    });

    it('does not call the API for a form the schema refuses', async () => {
      const form = validForm();
      form.set('name', ' ');

      const state = await saveRule(INITIAL_RULE_FORM_STATE, form);

      expect(state).toMatchObject({ status: 'refused', fieldErrors: { name: 'nameBlank' } });
      expect(callApiAsUser).not.toHaveBeenCalled();
    });

    it('puts an API violation back on its field', async () => {
      callApiAsUser.mockResolvedValue({
        ok: false,
        problem: { status: 422, title: 'Unprocessable', detail: 'x', code: 'unknown_segment' },
      });

      const state = await saveRule(INITIAL_RULE_FORM_STATE, validForm());

      expect(state).toMatchObject({
        status: 'refused',
        formError: 'invalid',
        fieldErrors: { segmentCode: 'segmentUnknown' },
        values: { name: 'Winter coffee' },
      });
    });
  });
});
