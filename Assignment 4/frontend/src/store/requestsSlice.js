import { createSlice } from '@reduxjs/toolkit';
import { api, toQuery } from '../api/client';
import { apiThunk } from './apiThunk';
import { notify } from './toastsSlice';

/** query: { q, status, priority, categoryId, page, limit } */
export const fetchRequests = apiThunk('requests/fetchList', (query) => api(`/requests${toQuery(query)}`));
/** id is the text from the URL */
export const fetchRequest = apiThunk('requests/fetchOne', (id) => api(`/requests/${id}`));

export const createRequest = apiThunk('requests/create', (body) => api('/requests', { method: 'POST', body }));
export const updateRequest = apiThunk('requests/update', ({ id, body }) => api(`/requests/${id}`, { method: 'PATCH', body }));

const DONE = {
  assign: 'Technician assigned.',
  start: 'Work started.',
  resolve: 'Request marked as resolved.',
  close: 'Request closed. Thank you for confirming.',
  reopen: 'Request reopened.',
  cancel: 'Request cancelled.',
  feedback: 'Feedback saved. Thank you.',
};

/** One thunk for every workflow step: POST /requests/:id/<action> */
export const runAction = apiThunk('requests/runAction', async ({ id, action, body }, { dispatch }) => {
  try {
    const result = await api(`/requests/${id}/${action}`, { method: 'POST', body });
    dispatch(notify(DONE[action]));
    return result;
  } finally {
    // reload after a failure too: a 409 usually means somebody else has just changed the request
    await dispatch(fetchRequest(String(id)));
  }
});

const requestsSlice = createSlice({
  name: 'requests',
  initialState: {
    list: { items: [], page: 1, total: 0, totalPages: 0, status: 'idle', error: null, latest: null },
    details: { id: null, data: null, status: 'idle', error: null },
  },
  reducers: {},
  extraReducers: (builder) =>
    builder
      .addCase(fetchRequests.pending, ({ list }, { meta }) => {
        list.status = 'loading';
        list.latest = meta.requestId;
      })
      .addCase(fetchRequests.fulfilled, ({ list }, { payload, meta }) => {
        if (list.latest !== meta.requestId) return; // an older, slower search: ignore its result
        Object.assign(list, payload, { status: 'ready', error: null });
      })
      .addCase(fetchRequests.rejected, ({ list }, { payload, meta }) => {
        if (list.latest === meta.requestId) Object.assign(list, { status: 'failed', error: payload });
      })
      .addCase(fetchRequest.pending, ({ details }, { meta }) => {
        // keep showing the same request while it reloads; clear it when another one is opened
        if (details.id !== meta.arg) Object.assign(details, { id: meta.arg, data: null });
        details.status = 'loading';
        details.error = null;
      })
      .addCase(fetchRequest.fulfilled, ({ details }, { payload, meta }) => {
        if (details.id === meta.arg) Object.assign(details, { data: payload, status: 'ready' });
      })
      .addCase(fetchRequest.rejected, ({ details }, { payload, meta }) => {
        if (details.id === meta.arg) Object.assign(details, { data: null, status: 'failed', error: payload });
      }),
});

export default requestsSlice.reducer;
