import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockConnectSocket = vi.fn();
const mockDisconnectSocket = vi.fn();

vi.mock('../services/api', () => ({
  default: {
    get: (...args) => mockApiGet(...args),
    post: (...args) => mockApiPost(...args),
    put: vi.fn(),
  },
}));

vi.mock('../services/socket', () => ({
  connectSocket: (...args) => mockConnectSocket(...args),
  disconnectSocket: (...args) => mockDisconnectSocket(...args),
}));

function TestHarness() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  if (loading) return <div>Loading</div>;
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? user.username : 'logged-out'}</span>
      <button onClick={() => logout()}>Sign Out</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('clears stale token and user storage when session verification fails', async () => {
    localStorage.setItem('token', 'stale-jwt');
    localStorage.setItem('user', JSON.stringify({ username: 'sunilkumar' }));
    mockApiGet.mockRejectedValueOnce(new Error('401 Unauthorized'));

    render(
      <AuthProvider>
        <TestHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('logged-out');
    });
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('calls /auth/logout, clears storage, disconnects socket, and resets user on logout', async () => {
    localStorage.setItem('token', 'valid-jwt');
    mockApiGet.mockResolvedValueOnce({
      data: { _id: 'u1', username: 'sunilkumar', email: 's@example.com' },
    });
    mockApiPost.mockResolvedValueOnce({ data: { message: 'Logged out' } });

    render(
      <AuthProvider>
        <TestHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('sunilkumar');
    });

    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('logged-out');
    });
    expect(mockApiPost).toHaveBeenCalledWith('/auth/logout');
    expect(mockDisconnectSocket).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});
