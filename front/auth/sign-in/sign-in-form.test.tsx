// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { messages } from '@/i18n/messages';
import { SignInForm } from './sign-in-form';
import type { SignInState } from './sign-in-state';

vi.mock('@marsidev/react-turnstile', () => ({
  Turnstile: (): React.JSX.Element => (
    <input type="hidden" name="cf-turnstile-response" value="test-token" />
  ),
}));

type Action = (previous: SignInState, form: FormData) => Promise<SignInState>;

const renderForm = (action: Action): void => {
  render(
    <NextIntlClientProvider locale="en" messages={messages.en}>
      <SignInForm action={action} nextPath="/en/rules" captchaSiteKey="site-key" />
    </NextIntlClientProvider>,
  );
};

const fillAndSubmit = async (): Promise<void> => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('E-mail'), 'manager@oneprice.example');
  await user.type(screen.getByLabelText('Password'), 'wrong-password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
};

describe('SignInForm', () => {
  it('starts with empty fields and no error', () => {
    renderForm(vi.fn<Action>());

    expect(screen.getByLabelText('E-mail')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('sends the credentials, the Turnstile token and the target page', async () => {
    const action = vi.fn<Action>().mockResolvedValue({ status: 'idle' });
    renderForm(action);

    await fillAndSubmit();

    const sent = action.mock.calls[0]?.[1];
    expect(Object.fromEntries(sent?.entries() ?? [])).toEqual({
      next: '/en/rules',
      email: 'manager@oneprice.example',
      password: 'wrong-password',
      'cf-turnstile-response': 'test-token',
    });
  });

  it('shows the button as busy while the attempt runs', async () => {
    const attempt = Promise.withResolvers<SignInState>();
    renderForm(() => attempt.promise);

    await fillAndSubmit();

    expect(await screen.findByRole('button', { name: 'Signing in…' })).toBeDisabled();
    // React entangles pending actions: settle this one so the next test's action can finish.
    attempt.resolve({ status: 'idle' });
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('announces a refusal and keeps the e-mail typed', async () => {
    renderForm(() =>
      Promise.resolve({
        status: 'error',
        error: 'invalidCredentials',
        email: 'manager@oneprice.example',
      }),
    );

    await fillAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid e-mail or password.');
    expect(screen.getByLabelText('E-mail')).toHaveValue('manager@oneprice.example');
  });
});
