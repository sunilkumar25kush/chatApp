import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminLogin from './AdminLogin';

const mockLogin = vi.fn();
const mockLoginWithGoogle = vi.fn();
const mockVerifyMfa = vi.fn();

vi.mock('../context/AdminAuthContext', () => ({
  useAdminAuth: () => ({
    admin: null,
    login: mockLogin,
    loginWithGoogle: mockLoginWithGoogle,
    verifyMfa: mockVerifyMfa,
  }),
}));

vi.mock('../context/AdminThemeContext', () => ({
  useAdminTheme: () => ({
    theme: 'light',
    toggleTheme: vi.fn(),
  }),
}));

vi.mock('../components/AdminToaster', () => ({
  adminToast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@react-oauth/google', () => ({
  GoogleOAuthProvider: ({ children }) => <>{children}</>,
  GoogleLogin: ({ onSuccess, logo_alignment, width }) => (
    <button
      type="button"
      data-testid="admin-google-signin"
      data-logo-alignment={logo_alignment}
      data-width={width ?? ''}
      onClick={() => onSuccess({ credential: 'google-id-token-123' })}
    >
      Sign in with Google
    </button>
  ),
}));

describe('AdminLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks login attempts for any email other than sunilkumar25@navgurukul.org', async () => {
    render(
      <MemoryRouter>
        <AdminLogin />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'someoneelse@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'SomePass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in securely/i }));

    expect(mockLogin).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/only the authorized administrator gmail can sign in/i)
    ).toBeInTheDocument();
  });

  it('renders centered Google Sign-In button and authenticates via loginWithGoogle', async () => {
    mockLoginWithGoogle.mockResolvedValueOnce({
      mfaRequired: false,
      admin: { email: 'sunilkumar25@navgurukul.org', mfaEnabled: true },
    });

    const { container } = render(
      <MemoryRouter>
        <AdminLogin />
      </MemoryRouter>
    );

    const googleWrapper = container.querySelector('.admin-login__google');
    expect(googleWrapper).toBeInTheDocument();

    const googleButton = screen.getByTestId('admin-google-signin');
    expect(googleButton).toHaveAttribute('data-logo-alignment', 'center');
    expect(googleButton).toHaveAttribute('data-width', '');

    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(mockLoginWithGoogle).toHaveBeenCalledWith('google-id-token-123');
    });
  });
});
