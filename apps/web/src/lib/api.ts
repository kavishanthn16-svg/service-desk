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
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError(
      0,
      'Unable to connect to the server. Please check your connection and try again.',
    );
  }
  if (!response.ok) {
    let message = `API returned HTTP ${response.status}`;
    let details: Record<string, unknown> | undefined;
    try {
      details = (await response.json()) as Record<string, unknown>;
      message = (details.message as string | undefined) ?? message;
    } catch {
      /* keep status message */
    }
    const friendly =
      response.status === 401
        ? 'Your session has expired. Please sign in again.'
        : response.status === 403
          ? 'You do not have permission to perform this action.'
          : response.status === 404
            ? 'The requested record could not be found.'
            : response.status >= 500
              ? 'Something went wrong. Please try again.'
              : message;
    throw new ApiError(response.status, friendly, details);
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

export type CustomerStatus = 'ACTIVE' | 'INACTIVE';
export type Contact = {
  id: string;
  name: string;
  emailNormalized: string;
  phoneNormalized: string;
  type: 'PRIMARY' | 'LOCATION';
};
export type Customer = {
  id: string;
  reference: string;
  name: string;
  status: CustomerStatus;
  createdAt: string;
  contacts?: Contact[];
  locations?: Array<{ id: string; label: string; address: string; contact: Contact }>;
  _count?: { locations?: number; requests?: number };
};
export type CustomerPage = {
  items: Customer[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
export type CustomerInput = {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  confirmSharedContact?: boolean;
  reviewedContactFingerprint?: string;
};

async function csrfMutation<T>(path: string, body?: unknown, method = 'POST') {
  const { csrfToken } = await getCsrfToken();
  return request<T>(path, {
    method,
    headers: { 'X-CSRF-Token': csrfToken },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function getCustomers(
  params: { search?: string; status?: CustomerStatus; page?: number; pageSize?: number } = {},
) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(
    ([key, value]) => value !== undefined && query.set(key, String(value)),
  );
  return request<CustomerPage>(`/customers${query.size ? `?${query}` : ''}`);
}
export function getCustomer(id: string) {
  return request<Customer>(`/customers/${id}`);
}
export function createCustomer(input: CustomerInput) {
  return csrfMutation<Customer>('/customers', input);
}
export function updateCustomer(id: string, input: Partial<CustomerInput>) {
  return csrfMutation<Customer>(`/customers/${id}`, input, 'PATCH');
}
export function setCustomerStatus(id: string, status: CustomerStatus) {
  return csrfMutation<Customer>(`/customers/${id}/status`, { status }, 'PATCH');
}

export type LocationInput = {
  label: string;
  address: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
};
export function getLocations(customerId: string) {
  return request<NonNullable<Customer['locations']>>(`/customers/${customerId}/locations`);
}
export function createLocation(customerId: string, input: LocationInput) {
  return csrfMutation(`/customers/${customerId}/locations`, input);
}

export type Priority = 'URGENT' | 'NORMAL' | 'LOW';
export type ServiceRequest = {
  id: string;
  reference: string;
  status: 'NEW' | 'TRIAGED' | 'ASSIGNED' | 'RESOLVED' | 'CLOSED';
  priority: Priority;
  createdAt: string;
  dueAt: string;
  version: number;
  assignedTechnicianId?: string;
  assignedTechnician?: { id: string; fullName: string; email?: string } | null;
  resolvedAt?: string | null;
  resolutionNotes?: string | null;
  closedAt?: string | null;
  customer?: { id?: string; name: string; reference?: string };
  location?: { id?: string; label: string; address?: string };
  slaState?: string;
  isOverdue?: boolean;
  title?: string;
  description?: string;
  category?: string;
  events?: Array<{
    type: string;
    occurredAt: string;
    previousStatus?: string;
    newStatus?: string;
    note?: string;
    changes?: Record<string, unknown>;
    actor?: { fullName: string; role?: string };
  }>;
};
export type RequestInput = {
  customerId: string;
  locationId: string;
  category: string;
  title: string;
  description: string;
  priority: Priority;
  clientRequestId: string;
};
export type RequestQueue = {
  items: ServiceRequest[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
  counts: {
    total: number;
    NEW: number;
    TRIAGED: number;
    ASSIGNED: number;
    RESOLVED: number;
    CLOSED: number;
    overdue: number;
  };
  evaluatedAt: string;
};
export type RequestQueueParams = {
  q?: string;
  priority?: Priority;
  status?: ServiceRequest['status'];
  overdue?: 'true' | 'false';
  page?: number;
  pageSize?: number;
  technicianId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
};
export function getRequests(params: RequestQueueParams = {}, signal?: AbortSignal) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(
    ([key, value]) => value !== undefined && value !== '' && query.set(key, String(value)),
  );
  return request<RequestQueue>(`/requests${query.size ? `?${query}` : ''}`, { signal });
}
export function getRequest(id: string) {
  return request<ServiceRequest>(`/requests/${id}`);
}
export function getRequestEvents(id: string) {
  return request<NonNullable<ServiceRequest['events']>>(`/requests/${id}/events`);
}
export function createRequest(input: RequestInput) {
  return csrfMutation<ServiceRequest>('/requests', input);
}
export type RequestUpdateInput = {
  version: number;
  category?: string;
  title?: string;
  description?: string;
  priority?: Priority;
};
export function updateRequest(id: string, input: RequestUpdateInput) {
  return csrfMutation<ServiceRequest>(`/requests/${id}`, input, 'PATCH');
}
export type RequestActionInput = {
  action: 'TRIAGE' | 'PROGRESS' | 'RESOLVE' | 'CLOSE';
  version: number;
  note?: string;
  resolutionNotes?: string;
};
export function applyRequestAction(id: string, input: RequestActionInput) {
  return csrfMutation<ServiceRequest>(`/requests/${id}/status`, input, 'PATCH');
}
export type Technician = { id: string; fullName: string; email: string };
export function getEligibleTechnicians() {
  return request<Technician[]>('/requests/technicians');
}
export function assignRequest(
  id: string,
  input: { action: 'ASSIGN' | 'REASSIGN'; technicianId: string; version: number },
) {
  return csrfMutation<ServiceRequest>(`/requests/${id}/status`, input, 'PATCH');
}
export type DemoSlaPosition = 'before' | 'at' | 'after' | 'reset';
export type DemoSlaState = { enabled: boolean; evaluationAt: string | null };
export function getDemoSlaState() {
  return request<DemoSlaState>('/demo/sla/state');
}
export function setDemoSlaPosition(requestId: string | undefined, position: DemoSlaPosition) {
  return csrfMutation<DemoSlaState>('/demo/sla/evaluate', { requestId, position });
}
