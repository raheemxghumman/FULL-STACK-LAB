import { createSlice } from '@reduxjs/toolkit';
import { api } from '../api/client';
import { apiThunk } from './apiThunk';

export const fetchDashboard = apiThunk('reports/dashboard', () => api('/dashboard'));
/** Workload, categories and ratings of every technician (dispatcher only). */
export const fetchTechnicians = apiThunk('reports/technicians', () => api('/reports/technicians'));

const initial = { data: null, status: 'idle', error: null };

const reportsSlice = createSlice({
  name: 'reports',
  initialState: { dashboard: initial, technicians: initial },
  reducers: {},
  extraReducers: (builder) => {
    for (const [key, thunk] of [['dashboard', fetchDashboard], ['technicians', fetchTechnicians]]) {
      builder
        .addCase(thunk.pending, (state) => {
          state[key].status = 'loading';
        })
        .addCase(thunk.fulfilled, (state, { payload }) => {
          state[key] = { data: payload, status: 'ready', error: null };
        })
        .addCase(thunk.rejected, (state, { payload }) => {
          state[key] = { data: null, status: 'failed', error: payload };
        });
    }
  },
});

export default reportsSlice.reducer;
