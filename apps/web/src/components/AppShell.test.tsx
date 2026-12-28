import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';

const logout = vi.fn();
vi.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { id: 'u1', fullName: 'Iris Intake', email: 'intake@example.com', role: 'INTAKE' },
    logout,
    isLoggingOut: false,
  }),
}));
vi.mock('@/components/ui/toast', () => ({ useToast: () => vi.fn() }));

describe('AppShell account interactions', () => {
  it('requires confirmation before logging out and keeps the session on cancel', () => {
    render(
      <MemoryRouter>
        <AppShell />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    expect(screen.getByRole('heading', { name: 'Log out of ServiceDesk?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(logout).not.toHaveBeenCalled();
  });

  it('calls the existing logout boundary only after confirmation', () => {
    logout.mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <AppShell />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
