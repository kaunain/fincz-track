import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AuthPage from './AuthPage';

const { mockNavigate, mockDemoLogin, mockLoginWithToken, mockLogin, mockVerifyMfa } = vi.hoisted(
  () => ({
    mockNavigate: vi.fn(),
    mockDemoLogin: vi.fn(),
    mockLoginWithToken: vi.fn(),
    mockLogin: vi.fn(),
    mockVerifyMfa: vi.fn(),
  })
);

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../utils/auth', () => ({
  useAuth: () => ({
    demoLogin: mockDemoLogin,
    loginWithToken: mockLoginWithToken,
  }),
}));

vi.mock('../utils/api', () => ({
  authAPI: {
    login: mockLogin,
    signup: vi.fn(),
    verifyMfa: mockVerifyMfa,
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe('AuthPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDemoLogin.mockResolvedValue(undefined);
    mockLoginWithToken.mockResolvedValue(undefined);
    mockLogin.mockResolvedValue({ data: { token: 'jwt-token' } });
  });

  it('signs in with 1-click demo login and navigates to dashboard', async () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Try Live Demo/i }));

    await waitFor(() => {
      expect(mockDemoLogin).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('submits email/password login and navigates to dashboard', async () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'SecretPass1!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('user@example.com', 'SecretPass1!');
      expect(mockLoginWithToken).toHaveBeenCalledWith('jwt-token');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('handles 2FA challenge and verifies MFA code', async () => {
    mockLogin.mockResolvedValueOnce({ data: { mfaRequired: true, tempToken: 'tmp-123' } });
    mockVerifyMfa.mockResolvedValueOnce({ data: { token: 'mfa-jwt' } });

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'mfa@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'SecretPass1!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    const mfaInput = await screen.findByPlaceholderText(/123456 or recovery code/i);
    fireEvent.change(mfaInput, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify 2FA/i }));

    await waitFor(() => {
      expect(mockVerifyMfa).toHaveBeenCalledWith('tmp-123', '123456');
      expect(mockLoginWithToken).toHaveBeenCalledWith('mfa-jwt');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });
});
