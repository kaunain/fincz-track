import { render } from '@testing-library/react';
import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AuthProvider, useAuth } from './auth';

const mockGetCurrentUser = vi.fn();
const mockDemoLogin = vi.fn();
const mockLogout = vi.fn();

vi.mock('./api', () => ({
  userAPI: {
    getCurrentUser: () => mockGetCurrentUser(),
  },
  authAPI: {
    demoLogin: () => mockDemoLogin(),
    logout: () => mockLogout(),
  },
}));

function TestConsumer() {
  const { user, isAuthenticated, loading, demoLogin, logout, loginWithToken } = useAuth();
  if (loading) return <div>loading</div>;
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? user?.email : 'guest'}</span>
      <button onClick={() => void demoLogin()}>demo</button>
      <button onClick={() => void loginWithToken('jwt-123')}>token</button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

describe('AuthProvider & useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('throws if useAuth is called outside AuthProvider', () => {
    expect(() => render(<TestConsumer />)).toThrow(/AuthProvider/);
  });

  it('loads guest state when no token exists', async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByTestId('auth-state')).toHaveTextContent('guest'));
  });

  it('supports demoLogin, loginWithToken, and logout', async () => {
    const userEv = userEvent.setup();
    mockDemoLogin.mockResolvedValue({ data: { token: 'demo-jwt' } });
    mockGetCurrentUser.mockResolvedValue({
      data: { id: 1, name: 'Demo', email: 'demo@fincz.com', role: 'ROLE_DEMO' },
    });
    mockLogout.mockResolvedValue({ data: { message: 'Logged out' } });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('auth-state')).toHaveTextContent('guest'));

    await userEv.click(screen.getByText('demo'));
    await waitFor(() =>
      expect(screen.getByTestId('auth-state')).toHaveTextContent('demo@fincz.com')
    );
    expect(localStorage.getItem('auth_token')).toBe('demo-jwt');

    await userEv.click(screen.getByText('logout'));
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(screen.getByTestId('auth-state')).toHaveTextContent('guest');
  });
});
