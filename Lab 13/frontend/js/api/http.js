/* ==========================================================================
   Kashi Ghar — the axios client (Lab 12)
   Author: Abdul Raheem · 241854
   --------------------------------------------------------------------------
   Every request of the store goes through this one axios instance:

     instance               base URL, 10 s timeout, JSON
     request interceptor    adds "Authorization: Bearer <token>" when logged in
     response interceptor   retries a GET that got no answer, ends the session
                            on 401, and turns every failure into an ApiError

   The functions that call it, one per endpoint, are in services.js.
   Extra options a call may set in its config:
     skipAuth  do not send the token          retries  how often to retry (GET only)
   ========================================================================== */
import axios from 'axios';
import { API_URL, DEMO } from './config.js';

const TOKEN_KEY = 'kg_token';

/* localStorage when "remember me" is ticked, otherwise only this tab (sessionStorage). */
export const token = {
  get: () => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY),
  set(value, remember) {
    token.clear();
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, value);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  }
};

/* The one error type the pages see. status is 0 when there was no answer at all. */
export class ApiError extends Error {
  constructor(message, { status = 0, data = null, cancelled = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.cancelled = cancelled;
    this.details = Array.isArray(data?.details) ? data.details : [];
  }
}

/* Watchers are told about each step of each request (the activity panel and the demo page use this). */
const watchers = new Set();
export const watch = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
const tell = (step, config, info = {}) => watchers.forEach((fn) => fn({ step, config, ...info }));

/* Set by app.js: what to do when the API says our login has ended. */
let sessionEnded = () => {};
export const onSessionEnded = (fn) => { sessionEnded = fn; };

/* ---------- the instance ------------------------------------------------- */
export const http = axios.create({
  baseURL: API_URL + '/api',
  timeout: 10000,
  headers: { Accept: 'application/json' }
});

/* An axios adapter is the part that really sends the request. On GitHub Pages it is replaced by
   one that answers from inside the browser; everything else in this file stays the same. */
if (DEMO) http.defaults.adapter = async (config) => (await import('./demo-adapter.js')).demoAdapter(config);

/* ---------- request interceptor ------------------------------------------ */
let nextId = 0;
http.interceptors.request.use((config) => {
  const jwt = token.get();
  if (jwt && !config.skipAuth) config.headers.set('Authorization', `Bearer ${jwt}`);
  config.id ??= ++nextId;          // a retry keeps its id and start time
  config.startedAt ??= Date.now();
  tell('request', config);
  return config;
});

/* ---------- response interceptor ----------------------------------------- */
http.interceptors.response.use(
  (response) => {
    tell('response', response.config, { status: response.status, response });
    return response;
  },
  async (error) => {
    const { config, response } = error;

    if (axios.isCancel(error)) {
      if (config) tell('cancelled', config);
      throw new ApiError('The request was cancelled.', { cancelled: true });
    }

    // No answer (server starting, Wi-Fi dropped): a GET changes nothing, so it is safe to send again.
    const attempt = config?.attempt ?? 0;
    if (!response && config?.method === 'get' && attempt < (config.retries ?? 2)) {
      config.attempt = attempt + 1;
      tell('retry', config, { attempt: config.attempt });
      await new Promise((done) => setTimeout(done, 300 * 2 ** attempt));
      return http(config);
    }

    const status = response?.status ?? 0;
    const data = response?.data ?? null;
    if (config) tell('error', config, { status, response });

    if (status === 401 && config.headers.has('Authorization')) {
      token.clear();
      sessionEnded();
    }
    throw new ApiError(messageFor(error, status, data), { status, data });
  }
);

function messageFor(error, status, data) {
  if (status === 422 && Array.isArray(data?.details)) {
    const parts = data.details.map((d) => d.message).filter(Boolean);
    if (parts.length) return parts.join(' ');
  }
  if (data?.error) return data.error;
  if (status) return `The server answered with an error (${status}).`;
  if (error.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.';
  return `The Kashi Ghar API${API_URL ? ' at ' + API_URL : ''} could not be reached. Is the backend running?`;
}
