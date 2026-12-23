import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from './Login';

vi.mock('../context/useAuth', () => ({
  useAuth: () => ({
    login: vi.fn(),
    error: null,
    setError: vi.fn(),
  }),
}));

vi.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    resolvedMode: 'light',
  }),
}));

vi.mock('@react-oauth/google', () => ({
  GoogleOAuthProvider: ({ children }) => <>{children}</>,
  GoogleLogin: ({ logo_alignment, width, containerProps }) => (
    <div style={containerProps?.style}>
      <button
        type="button"
        data-testid="user-google-signin"
        data-logo-alignment={logo_alignment}
        data-width={width ?? ''}
      >
        Google Sign In
      </button>
    </div>
  ),
}));

describe('Login page Google Sign-In centering', () => {
  it('renders GoogleLogin inside centered .auth-google-container without invalid percentage width', () => {
    const { container } = render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const googleContainer = container.querySelector('.auth-google-container');
    expect(googleContainer).toBeInTheDocument();

    const googleBtn = screen.getByTestId('user-google-signin');
    expect(googleBtn).toHaveAttribute('data-logo-alignment', 'center');
    expect(googleBtn).toHaveAttribute('data-width', '');
  });
});
