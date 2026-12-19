/* Where the backend is.
     opened from the frontend server (http://localhost:5173)  ->  http://localhost:3000, another origin, so CORS applies
     opened from the backend itself (/store/)                 ->  the same origin
     opened on GitHub Pages                                   ->  demo mode: there is no server, see demo-adapter.js */
const page = globalThis.location;

export const DEMO = Boolean(page && page.hostname.endsWith('github.io')) ||
  new URLSearchParams(page ? page.search : '').get('api') === 'demo';

export const API_URL = globalThis.KG_API_URL ??
  (DEMO ? '' : page && page.pathname.startsWith('/store/') ? page.origin : 'http://localhost:3000');
