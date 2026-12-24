export type HealthResponse = { status: string; service: string; timestamp: string };
export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'INTAKE' | 'COORDINATOR' | 'TECHNICIAN';
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    let message = `API returned HTTP ${response.status}`;
    try {
      message = ((await response.json()) as { message?: string }).message ?? message;
    } catch {
      /* keep status message */
    }
    throw new ApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>('/health', { signal });
}

export async function getCsrfToken() {
  return request<{ csrfToken: string }>('/auth/csrf');
}
export async function getCurrentUser() {
  try {
    return (await request<{ user: AuthUser }>('/auth/me')).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
export async function login(email: string, password: string) {
  const { csrfToken } = await getCsrfToken();
  return (
    await request<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      headers: { 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ email, password }),
    })
  ).user;
}
export async function logout() {
  const { csrfToken } = await getCsrfToken();
  await request('/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrfToken } });
}
