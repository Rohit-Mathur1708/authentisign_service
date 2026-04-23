import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AuthProvider } from './AuthContext';
import { useAuth } from '@/hooks/useAuth';

vi.mock('@/lib/api', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
  },
}));

function Probe() {
  const { isAuthenticated, user, hasPermission } = useAuth();

  return (
    <div>
      <div data-testid="auth-state">{isAuthenticated ? 'authenticated' : 'anonymous'}</div>
      <div data-testid="user-email">{user?.email ?? 'none'}</div>
      <div data-testid="permission-check">{hasPermission('reports.read') ? 'allowed' : 'denied'}</div>
    </div>
  );
}

describe('AuthProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts unauthenticated when no stored session exists', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
    expect(screen.getByTestId('permission-check')).toHaveTextContent('denied');
  });

  it('hydrates from localStorage and exposes permissions', () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem(
      'user',
      JSON.stringify({
        userId: 'user-1',
        email: 'admin@demo.com',
        firstName: 'Admin',
        lastName: 'User',
        tenantId: 'tenant-1',
        role: 'Admin',
        permissions: ['reports.read'],
      }),
    );

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('user-email')).toHaveTextContent('admin@demo.com');
    expect(screen.getByTestId('permission-check')).toHaveTextContent('allowed');
  });
});