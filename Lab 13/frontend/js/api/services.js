/* ==========================================================================
   Kashi Ghar — one function per endpoint of the NestJS backend (Lab 12)
   Each returns the response body, or throws an ApiError (see http.js).
   `options` is passed on to axios, for example { signal } to cancel a search.
   ========================================================================== */
import { API_URL, DEMO } from './config.js';
import { http } from './http.js';

const body = (request) => request.then((response) => response.data);
const seg = encodeURIComponent;

export const systemApi = {
  health: () => body(http.get('/health', { baseURL: API_URL })),
  demo: DEMO
};

export const catalogApi = {
  // axios builds the query string from params, and leaves out the undefined ones
  products: ({ category, q, sort } = {}, options) => body(http.get('/products', { ...options, params: { category, q, sort } })),
  categories: () => body(http.get('/categories')),
  deliveryOptions: () => body(http.get('/delivery-options'))
};

export const cartApi = {
  create: () => body(http.post('/carts')),
  get: (id) => body(http.get(`/carts/${seg(id)}`)),
  addItem: (id, productId, qty) => body(http.post(`/carts/${seg(id)}/items`, { productId, qty })),
  setQty: (id, productId, qty) => body(http.patch(`/carts/${seg(id)}/items/${seg(productId)}`, { qty })),
  removeItem: (id, productId) => body(http.delete(`/carts/${seg(id)}/items/${seg(productId)}`)),
  clear: (id) => body(http.delete(`/carts/${seg(id)}/items`)),
  applyCoupon: (id, code) => body(http.put(`/carts/${seg(id)}/coupon`, { code })),
  removeCoupon: (id) => body(http.delete(`/carts/${seg(id)}/coupon`))
};

export const authApi = {
  signup: (account) => body(http.post('/auth/signup', account, { skipAuth: true })),
  login: (email, password, remember) => body(http.post('/auth/login', { email, password, remember }, { skipAuth: true })),
  logout: () => body(http.post('/auth/logout')),
  me: () => body(http.get('/auth/me')),
  emailAvailable: (email) => body(http.get('/auth/email-available', { params: { email } }))
};

export const reviewApi = {
  list: () => body(http.get('/reviews')),
  summary: () => body(http.get('/reviews/summary')),
  add: (review) => body(http.post('/reviews', review))
};

export const orderApi = {
  list: () => body(http.get('/orders')),
  place: (order) => body(http.post('/orders', order)),
  cancel: (id) => body(http.patch(`/orders/${seg(id)}`, { status: 'Cancelled' }))
};
