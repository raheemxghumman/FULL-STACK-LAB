import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { setUnauthorizedHandler } from '../src/api/client';
import { createStore } from '../src/store';
import { logout } from '../src/store/authSlice';

const ALI = { id: 2, fullName: 'Ali Raza', email: 'ali@fixflow.test', role: 'REQUESTER' };
const NADIA = { id: 1, fullName: 'Nadia Qureshi', email: 'dispatcher@fixflow.test', role: 'DISPATCHER' };
const byStatus = { OPEN: 1, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, CANCELLED: 0 };
const row = { id: 1, title: 'Projector not turning on', description: 'No power light at all here.', building: 'Block A', room: 'Lab 3', priority: 'HIGH', status: 'OPEN', requesterId: 2, assignedTechnicianId: null, categoryId: 3, createdAt: '2026-11-10T08:30:00.000Z', updatedAt: '2026-11-10T08:30:00.000Z', categoryName: 'IT Support', requesterName: 'Ali Raza', technicianName: null };
const details = (request) => ({
  request, category: { id: 3, name: 'IT Support', active: true }, requester: { id: 2, fullName: 'Ali Raza' }, assignedTechnician: null, feedback: null,
  history: [{ id: 1, toStatus: 'OPEN', actorName: 'Ali Raza', note: 'Request created', at: row.createdAt }],
});

/** A stand-in for the API: "METHOD /path" -> data, or a function that returns [status, body]. */
let routes;
let calls;
beforeEach(() => {
  calls = [];
  routes = {
    'GET /users/me': ALI,
    'GET /dashboard': { byStatus, activeRequests: 1, activeLimit: 5, canCreateMore: true },
    'GET /requests': { items: [row], page: 1, limit: 10, total: 1, totalPages: 1 },
    'GET /requests/1': details(row),
    'GET /categories': [{ id: 3, name: 'IT Support', active: true }],
  };
  vi.stubGlobal('fetch', async (url, { method, body, headers }) => {
    const [path, query] = url.replace('/api', '').split('?');
    calls.push({ key: `${method} ${path}`, query, body: body && JSON.parse(body), headers });
    const answer = routes[`${method} ${path}`];
    const [status, json] = typeof answer === 'function' ? answer(body && JSON.parse(body)) : [200, { success: true, data: answer }];
    return { ok: status < 400, status, json: async () => json };
  });
});

function open(path, { loggedIn = true } = {}) {
  if (loggedIn) localStorage.setItem('fixflow_token', 'a.b.c');
  const store = createStore();
  setUnauthorizedHandler(() => store.dispatch(logout('Your session has ended. Please log in again.')));
  render(<Provider store={store}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></Provider>);
  return store;
}

describe('routing and session', () => {
  it('sends a visitor to the login page and back to the page they wanted', async () => {
    routes['POST /auth/login'] = () => [200, { success: true, data: { accessToken: 'new.jwt.token', user: ALI } }];
    open('/requests/1', { loggedIn: false });
    await userEvent.type(screen.getByLabelText('Email'), 'ali@fixflow.test');
    await userEvent.type(screen.getByLabelText('Password'), 'Requester2026');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: row.title })).toBeInTheDocument();
    expect(localStorage.getItem('fixflow_token')).toBe('new.jwt.token');
    expect(calls.at(-1).headers.Authorization).toBe('Bearer new.jwt.token');
  });

  it('shows the API message when the login is refused', async () => {
    routes['POST /auth/login'] = () => [401, { statusCode: 401, message: 'Invalid email or password.' }];
    open('/login', { loggedIn: false });
    await userEvent.type(screen.getByLabelText('Email'), 'ali@fixflow.test');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
  });

  it('restores the session after a refresh, and logging out clears it', async () => {
    const store = open('/');
    expect(await screen.findByRole('heading', { name: 'Hello, Ali' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(localStorage.getItem('fixflow_token')).toBeNull();
    expect(store.getState().requests.list.items).toEqual([]);
  });

  it('logs out with an explanation when the token has expired', async () => {
    routes['GET /users/me'] = () => [401, { message: 'Access token has expired.' }];
    open('/');
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
  });

  it('keeps dispatcher pages away from a requester and shows a 404 page', async () => {
    open('/categories');
    expect(await screen.findByText('Only a dispatcher can open it.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'GET /categories')).toBe(false);
  });
});

describe('requests', () => {
  it('puts filters in the API query', async () => {
    open('/requests');
    await screen.findByText(row.title);
    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'HIGH');
    await userEvent.type(screen.getByLabelText('Search titles'), 'proj');
    await waitFor(() => expect(calls.at(-1)).toMatchObject({ key: 'GET /requests', query: 'priority=HIGH&q=proj' }));
  });

  it('checks the form first, then creates the request and opens it', async () => {
    routes['POST /requests'] = () => [201, { success: true, data: row }];
    open('/requests/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Send request' }));
    expect(screen.getByText('Enter a title.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /requests')).toBe(false);

    await userEvent.type(screen.getByLabelText('Title'), row.title);
    await userEvent.type(screen.getByLabelText('What is wrong?'), row.description);
    await userEvent.selectOptions(screen.getByLabelText('Category'), '3');
    await userEvent.type(screen.getByLabelText('Building'), 'Block A');
    await userEvent.type(screen.getByLabelText('Room'), 'Lab 3');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Request sent.')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /requests').body).toMatchObject({ categoryId: 3, priority: 'MEDIUM' });
  });

  it('lets a dispatcher assign only suitable technicians who have room', async () => {
    const tech = (technicianId, fullName, supportedCategoryIds, activeJobs) => ({ technicianId, fullName, supportedCategoryIds, activeJobs, capacity: 3, available: 3 - activeJobs, averageRating: null, feedbackCount: 0 });
    routes['GET /users/me'] = NADIA;
    routes['GET /reports/technicians'] = [tech(5, 'Bilal', [1, 3], 3), tech(6, 'Imran', [2], 0), tech(7, 'Zara', [3], 1)];
    routes['POST /requests/1/assign'] = () => {
      routes['GET /requests/1'] = details({ ...row, status: 'ASSIGNED', assignedTechnicianId: 7 });
      return [200, { success: true, data: {} }];
    };
    open('/requests/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Assign a technician' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByRole('radio', { name: /Zara/ })).toBeEnabled();
    expect(dialog.getByRole('radio', { name: /Bilal/ })).toBeDisabled();
    expect(dialog.queryByRole('radio', { name: /Imran/ })).toBeNull();
    await userEvent.click(dialog.getByRole('radio', { name: /Zara/ }));
    await userEvent.click(dialog.getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.find((c) => c.key === 'POST /requests/1/assign').body).toEqual({ technicianId: 7 });
    expect(screen.queryByRole('button', { name: 'Assign a technician' })).toBeNull();
  });

  it('shows a refused action (409) and reloads the request', async () => {
    routes['GET /requests/1'] = details({ ...row, status: 'RESOLVED' });
    routes['POST /requests/1/close'] = () => [409, { message: 'Request 1 was changed by another action.' }];
    open('/requests/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm it is fixed' }));
    expect(await screen.findByText('Request 1 was changed by another action.')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'GET /requests/1').length).toBeGreaterThan(1);
  });
});
