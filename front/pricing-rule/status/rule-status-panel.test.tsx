// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routerMock } from '@/shared/testing/navigation-mock';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import { RuleStatusPanel } from './rule-status-panel';
import { activateRule, archiveRule, deleteRule } from './rule-status.actions';

vi.mock(
  '@/shared/i18n/navigation',
  async () => (await import('@/shared/testing/navigation-mock')).navigationMock,
);
vi.mock('./rule-status.actions', () => ({
  activateRule: vi.fn(),
  archiveRule: vi.fn(),
  deleteRule: vi.fn(),
}));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

describe('RuleStatusPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('offers a pricing manager to edit, activate, archive or delete a draft', () => {
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="draft" canWrite />);

    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/rules/7/edit');
    for (const action of ['Activate', 'Archive', 'Delete']) {
      expect(screen.getByRole('button', { name: action })).toBeEnabled();
    }
  });

  it('only offers to edit and archive an active rule, nothing on an archived one', () => {
    const { unmount } = renderWithIntl(
      <RuleStatusPanel id={7} version={3} status="active" canWrite />,
    );
    expect(screen.queryByRole('button', { name: 'Activate' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument();

    unmount();
    renderWithIntl(<RuleStatusPanel id={7} version={4} status="archived" canWrite />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('shows a data analyst the status only', () => {
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="draft" canWrite={false} />);

    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.getByText(/only a pricing manager can change them/)).toBeInTheDocument();
  });

  it('activates after confirmation, at the version shown, and reloads the rule', async () => {
    vi.mocked(activateRule).mockResolvedValue({ ok: true });
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="draft" canWrite />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Activate' }));
    expect(screen.getByRole('alertdialog', { name: 'Activate this rule?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Activate' }));

    expect(activateRule).toHaveBeenCalledWith(7, 3);
    expect(toastMock.success).toHaveBeenCalledWith('Rule activated.');
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('turns the edit link into a disabled button while a change runs', async () => {
    vi.mocked(activateRule).mockReturnValue(new Promise(() => undefined));
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="draft" canWrite />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Activate' }));
    await user.click(screen.getByRole('button', { name: 'Activate' }));

    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
  });

  it('does nothing when the confirmation is cancelled', async () => {
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="active" canWrite />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(archiveRule).not.toHaveBeenCalled();
  });

  it('explains a conflict and reloads the latest version', async () => {
    vi.mocked(archiveRule).mockResolvedValue({ ok: false, error: 'conflict' });
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="active" canWrite />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await user.click(screen.getByRole('button', { name: 'Archive' }));

    expect(toastMock.error).toHaveBeenCalledWith(
      expect.stringMatching(/^Someone changed this rule/),
    );
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('goes back to the list after deleting a draft', async () => {
    vi.mocked(deleteRule).mockResolvedValue({ ok: true });
    renderWithIntl(<RuleStatusPanel id={7} version={3} status="draft" canWrite />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(deleteRule).toHaveBeenCalledWith(7);
    expect(routerMock.push).toHaveBeenCalledWith('/rules');
  });
});
