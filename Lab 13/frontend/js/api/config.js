/* Where the backend is.
     in Docker (http://localhost:8085 or any address)  ->  the same address: nginx passes /api on to the backend container
     npm run dev (http://localhost:5173)               ->  http://localhost:3000, another origin, so CORS applies
     on GitHub Pages                                   ->  demo mode: there is no server, see demo-adapter.js */
const page = globalThis.location;

export const DEMO = Boolean(page && page.hostname.endsWith('github.io')) ||
  new URLSearchParams(page ? page.search : '').get('api') === 'demo';

export const API_URL = globalThis.KG_API_URL ??
  (DEMO ? '' : page && page.port !== '5173' ? page.origin : 'http://localhost:3000');
