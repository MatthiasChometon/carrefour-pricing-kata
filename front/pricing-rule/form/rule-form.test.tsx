// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routerMock } from '@/shared/testing/navigation-mock';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import { RuleForm, type RuleFormMode } from './rule-form';
import type { RuleFormState } from './saving/rule-form-state';
import { EMPTY_RULE_FORM } from './values/empty-rule-form';
import type { RuleFormValues } from './values/rule-form-values';

vi.mock(
  '@/shared/i18n/navigation',
  async () => (await import('@/shared/testing/navigation-mock')).navigationMock,
);
vi.mock('@/shared/catalog/search-products.action', () => ({ searchProductsAction: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

const SEGMENTS = [{ code: 'loyalty', label: 'Loyalty' }];
const CATEGORIES = [{ id: 3, code: 'dairy', label: 'Dairy' }];

const VALID_DRAFT: RuleFormValues = {
  ...EMPTY_RULE_FORM,
  name: 'Yoghurt week',
  percentageOff: '10',
  productId: '42',
  productLabel: 'Yoghurt',
  validFrom: '2027-01-04T08:00',
};

type Action = (previous: RuleFormState, form: FormData) => Promise<RuleFormState>;

const renderForm = (
  action: Action,
  values: RuleFormValues = VALID_DRAFT,
  mode: RuleFormMode = { kind: 'create' },
): void => {
  renderWithIntl(
    <RuleForm
      mode={mode}
      initialValues={values}
      categories={CATEGORIES}
      segments={SEGMENTS}
      action={action}
    />,
  );
};

describe('RuleForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checks the fields in the browser first: nothing is sent and the first wrong field takes the focus', async () => {
    const action = vi.fn<Action>();
    renderForm(action, EMPTY_RULE_FORM);

    await userEvent.click(screen.getByRole('button', { name: 'Create the draft' }));

    expect(action).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Some fields need a correction.');
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveAccessibleDescription('Enter a name.');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveFocus();
    expect(screen.getByText('Choose a product.')).toBeInTheDocument();
  });

  it('drops the error of a field once it is edited, and keeps the others until the next attempt', async () => {
    renderForm(vi.fn<Action>(), EMPTY_RULE_FORM);
    await userEvent.click(screen.getByRole('button', { name: 'Create the draft' }));

    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.type(name, 'Yoghurt week');

    expect(name).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText('Enter a name.')).not.toBeInTheDocument();
    expect(screen.getByText('Choose a product.')).toBeInTheDocument();
  });

  it('sends the typed values and the hidden version, then opens the saved rule afresh', async () => {
    const action = vi.fn<Action>((previous) =>
      Promise.resolve({ status: 'saved', attempt: previous.attempt + 1, ruleId: 9 }),
    );
    renderForm(action, VALID_DRAFT, { kind: 'edit', id: 9, version: 4, status: 'draft' });

    await userEvent.click(screen.getByRole('button', { name: 'Save the changes' }));

    await waitFor(() => {
      expect(routerMock.push).toHaveBeenCalledWith('/rules/9');
    });
    expect(routerMock.refresh).toHaveBeenCalled();
    const sent = action.mock.calls[0]?.[1];
    expect(sent?.get('ruleId')).toBe('9');
    expect(sent?.get('version')).toBe('4');
    expect(sent?.get('name')).toBe('Yoghurt week');
    expect(sent?.get('productId')).toBe('42');
    expect(toastMock.success).toHaveBeenCalledWith('Changes saved.');
  });

  it('shows the refusals of the API on their fields, with the values that were typed', async () => {
    const action = vi.fn<Action>((previous) =>
      Promise.resolve({
        status: 'refused',
        attempt: previous.attempt + 1,
        values: { ...VALID_DRAFT, validUntil: '2020-01-01T00:00' },
        fieldErrors: { validUntil: 'validityEndPast' },
        formError: 'invalid',
      }),
    );
    renderForm(action);

    await userEvent.click(screen.getByRole('button', { name: 'Create the draft' }));

    await screen.findByText('The end of an active rule cannot be moved into the past.');
    const end = screen.getByLabelText('End (optional)');
    expect(end).toHaveValue('2020-01-01T00:00');
    expect(end).toHaveAccessibleDescription(
      /The end of an active rule cannot be moved into the past\./,
    );
    await waitFor(() => {
      expect(end).toHaveFocus();
    });
  });

  it('explains a conflict and reloads the rule on demand', async () => {
    const action = vi.fn<Action>((previous) =>
      Promise.resolve({
        status: 'refused',
        attempt: previous.attempt + 1,
        values: VALID_DRAFT,
        fieldErrors: {},
        formError: 'conflict',
      }),
    );
    renderForm(action, VALID_DRAFT, { kind: 'edit', id: 9, version: 4, status: 'draft' });

    await userEvent.click(screen.getByRole('button', { name: 'Save the changes' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Someone saved this rule while you were editing it.');
    await waitFor(() => {
      expect(alert).toHaveFocus();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Reload the rule' }));
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('says the rule applies at any time only while it has no time window', async () => {
    renderForm(vi.fn<Action>());
    const windows = screen.getByRole('group', { name: 'Time windows' });
    expect(windows).toHaveAccessibleDescription(
      'None: the rule applies at any time of its validity.',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Add a time window' }));

    expect(windows).toHaveAccessibleDescription(
      'The rule applies only inside these windows, every week.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove time window 1' }));
    expect(windows).toHaveAccessibleDescription(
      'None: the rule applies at any time of its validity.',
    );
  });

  it('only offers the fields an active rule can still change', () => {
    renderForm(vi.fn<Action>(), VALID_DRAFT, { kind: 'edit', id: 9, version: 4, status: 'active' });

    expect(screen.getByText('Frozen while active')).toBeInTheDocument();
    expect(screen.queryByLabelText('Percentage off')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
    expect(screen.getByLabelText('Priority')).toBeInTheDocument();
  });
});
