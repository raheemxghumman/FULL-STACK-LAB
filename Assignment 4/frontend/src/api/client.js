// The only file that talks to the network. Every call goes to the NestJS API under /api.

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'fixflow_token';

/** The token is kept in localStorage so that refreshing the page keeps the user logged in. */
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)),
};

let onUnauthorized = () => {};
/** main.jsx registers what happens when the API refuses our token (expired session). */
export const setUnauthorizedHandler = (handler) => (onUnauthorized = handler);

/** status 0 means the API could not be reached. messages is always a list of readable sentences. */
export class ApiError extends Error {
  constructor(status, messages) {
    super(messages[0]);
    this.status = status;
    this.messages = messages;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const token = tokenStorage.get();
  let response;
  try {
    response = await fetch(BASE_URL + path, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, ['The server cannot be reached. Check that the backend is running, then try again.']);
  }

  const payload = await response.json().catch(() => null);
  if (response.ok && payload) return payload.data; // the API wraps results as { success, data, requestId }

  if (response.status === 401 && token) onUnauthorized();
  // no JSON means the error came from the dev proxy, not from the API
  if (!payload) throw new ApiError(0, ['The server did not answer. Check that the backend is running, then try again.']);
  throw new ApiError(response.status, [payload.message ?? 'Something went wrong.'].flat());
}

/** { q: 'abc', status: '' } -> "?q=abc" (empty values are left out) */
export function toQuery(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
}
