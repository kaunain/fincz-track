import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileSettings from './ProfileSettings';

const { mockRefreshUser, mockDisableMfa, mockUpdateProfile, mockGetAuditLogs } = vi.hoisted(() => ({
  mockRefreshUser: vi.fn(),
  mockDisableMfa: vi.fn(),
  mockUpdateProfile: vi.fn(),
  mockGetAuditLogs: vi.fn(),
}));

vi.mock('../utils/auth', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      email: 'alice@fincz.com',
      role: 'ROLE_USER',
      firstName: 'Alice',
      lastName: 'Doe',
      occupation: 'Engineer',
      city: 'Mumbai',
      financialGoals: 'Retirement',
      mfaEnabled: true,
    },
    isDemo: false,
    isAdmin: false,
    refreshUser: mockRefreshUser,
  }),
}));

vi.mock('../utils/api', () => ({
  authAPI: {
    disableMfa: mockDisableMfa,
    changePassword: vi.fn(),
    setupMfa: vi.fn(),
    enableMfa: vi.fn(),
  },
  userAPI: {
    updateProfile: mockUpdateProfile,
    getAuditLogs: mockGetAuditLogs,
  },
}));

describe('ProfileSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuditLogs.mockResolvedValue({ data: [] });
    mockRefreshUser.mockResolvedValue(undefined);
  });

  it('requires password or 2FA code before disabling MFA and submits payload', async () => {
    mockDisableMfa.mockResolvedValueOnce({ data: { message: 'MFA disabled' } });

    render(
      <MemoryRouter>
        <ProfileSettings />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Disable 2FA/i }));
    const input = screen.getByPlaceholderText(/Current password or 6-digit 2FA code/i);
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Disable/i }));

    await waitFor(() => {
      expect(mockDisableMfa).toHaveBeenCalledWith({ code: '123456' });
    });
    expect(mockRefreshUser).toHaveBeenCalled();
  });

  it('submits password when non-6-digit input is entered for disabling MFA', async () => {
    mockDisableMfa.mockResolvedValueOnce({ data: { message: 'MFA disabled' } });

    render(
      <MemoryRouter>
        <ProfileSettings />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Disable 2FA/i }));
    const input = screen.getByPlaceholderText(/Current password or 6-digit 2FA code/i);
    fireEvent.change(input, { target: { value: 'StrongPass@1' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Disable/i }));

    await waitFor(() => {
      expect(mockDisableMfa).toHaveBeenCalledWith({ password: 'StrongPass@1' });
    });
  });
});
