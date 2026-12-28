import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import Navbar from './Navbar';

const mockUseAuth = vi.fn();
const mockUseTheme = vi.fn();

vi.mock('../utils/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../context/ThemeContext', () => ({
  useTheme: () => mockUseTheme(),
}));

describe('Navbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseTheme.mockReturnValue({ dark: false, toggleTheme: vi.fn() });
  });

  it('returns null when unauthenticated', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false, user: null, logout: vi.fn() });
    const { container } = render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders navigation links, admin link for ROLE_ADMIN, and handles logout', async () => {
    const userEv = userEvent.setup();
    const logout = vi.fn();
    const toggleTheme = vi.fn();
    mockUseTheme.mockReturnValue({ dark: true, toggleTheme });
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      user: { email: 'admin@fincz.com', role: 'ROLE_ADMIN' },
      logout,
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Navbar />
      </MemoryRouter>
    );

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
    expect(screen.getByText('admin@fincz.com')).toBeInTheDocument();

    await userEv.click(screen.getByLabelText('Toggle theme'));
    expect(toggleTheme).toHaveBeenCalledTimes(1);

    await userEv.click(screen.getByRole('button', { name: /Logout/i }));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
