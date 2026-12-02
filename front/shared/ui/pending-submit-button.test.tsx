// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PendingSubmitButton } from './pending-submit-button';

describe('PendingSubmitButton', () => {
  it('says the form is applying until its navigation or action settles', async () => {
    render(
      <form action={() => new Promise<void>(() => undefined)}>
        <PendingSubmitButton label="Apply" pendingLabel="Applying…" />
      </form>,
    );
    const user = userEvent.setup();

    expect(screen.getByRole('button', { name: 'Apply' })).not.toHaveAttribute('aria-busy', 'true');
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    const button = await screen.findByRole('button', { name: 'Applying…' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeEnabled();
  });
});
