import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import PostLoginSandboxModal from './PostLoginSandboxModal';

const mockUseAuth = vi.fn();

vi.mock('../utils/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('PostLoginSandboxModal', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('does not render when user is unauthenticated', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false });
    render(<PostLoginSandboxModal />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders on first authenticated visit and dismisses on button click', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue({ isAuthenticated: true });
    render(<PostLoginSandboxModal />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Public Sandbox Notice')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Got it, Continue/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('fincz_sandbox_modal_seen')).toBe('1');
  });
});
