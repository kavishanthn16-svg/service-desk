import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('ServiceDesk application shell', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  it('renders branding and loading state', () => {
    vi.spyOn(global, 'fetch').mockImplementation(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByText('ServiceDesk')).toBeInTheDocument();
    expect(screen.getByText('Checking API availability')).toBeInTheDocument();
  });
  it('renders available state from the API response', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'service-desk-api',
          timestamp: new Date().toISOString(),
        }),
        { status: 200 },
      ),
    );
    render(<App />);
    await waitFor(() => expect(screen.getByText('Backend available')).toBeInTheDocument());
  });
  it('renders an error and retries when the API fails', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockRejectedValue(new Error('offline'));
    render(<App />);
    await waitFor(() => expect(screen.getByText('Backend unavailable')).toBeInTheDocument());
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'service-desk-api',
          timestamp: new Date().toISOString(),
        }),
        { status: 200 },
      ),
    );
    screen.getByRole('button', { name: /retry connection/i }).click();
    await waitFor(() => expect(screen.getByText('Backend available')).toBeInTheDocument());
  });
});
