import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('ServiceDesk application shell', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  it('renders session restoration state', () => {
    vi.spyOn(global, 'fetch').mockImplementation(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByText('Restoring your session…')).toBeInTheDocument();
  });
  it('renders available state from the API response', async () => {
    vi.spyOn(global, 'fetch').mockImplementation((input) =>
      Promise.resolve(
        new Response(
          String(input).endsWith('/auth/me')
            ? JSON.stringify({
                user: { id: '1', fullName: 'Test User', email: 'test@example.com', role: 'INTAKE' },
              })
            : JSON.stringify({
                status: 'ok',
                service: 'service-desk-api',
                timestamp: new Date().toISOString(),
              }),
          { status: 200 },
        ),
      ),
    );
    render(<App />);
    await waitFor(() => expect(screen.getByText('Backend available')).toBeInTheDocument());
  });
  it('renders an error and retries when the API fails', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockImplementation((input) =>
      String(input).endsWith('/auth/me')
        ? Promise.resolve(
            new Response(
              JSON.stringify({
                user: {
                  id: '1',
                  fullName: 'Test User',
                  email: 'test@example.com',
                  role: 'INTAKE',
                },
              }),
              { status: 200 },
            ),
          )
        : Promise.reject(new Error('offline')),
    );
    render(<App />);
    await waitFor(() => expect(screen.getByText('Backend unavailable')).toBeInTheDocument());
    fetchMock.mockImplementation((input) =>
      String(input).endsWith('/auth/me')
        ? Promise.resolve(
            new Response(
              JSON.stringify({
                user: { id: '1', fullName: 'Test User', email: 'test@example.com', role: 'INTAKE' },
              }),
              { status: 200 },
            ),
          )
        : Promise.resolve(
            new Response(
              JSON.stringify({
                status: 'ok',
                service: 'service-desk-api',
                timestamp: new Date().toISOString(),
              }),
              { status: 200 },
            ),
          ),
    );
    screen.getByRole('button', { name: /retry connection/i }).click();
    await waitFor(() => expect(screen.getByText('Backend available')).toBeInTheDocument());
  });
});
