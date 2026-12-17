import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import { api } from '../api/client';
import { apiThunk } from './apiThunk';

/** Dispatchers also get the deactivated categories; the API refuses that for everybody else. */
export const fetchCategories = apiThunk('categories/fetch', (_, { getState }) =>
  api(getState().auth.user.role === 'DISPATCHER' ? '/categories?includeInactive=true' : '/categories'),
);
export const createCategory = apiThunk('categories/create', (body) => api('/categories', { method: 'POST', body }));
export const updateCategory = apiThunk('categories/update', ({ id, body }) => api(`/categories/${id}`, { method: 'PATCH', body }));

const categoriesSlice = createSlice({
  name: 'categories',
  initialState: { items: [], status: 'idle', error: null },
  reducers: {},
  extraReducers: (builder) =>
    builder
      .addCase(fetchCategories.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchCategories.fulfilled, (state, { payload }) => ({ items: payload, status: 'ready', error: null }))
      .addCase(fetchCategories.rejected, (state, { payload }) => {
        state.status = 'failed';
        state.error = payload;
      })
      .addMatcher(isAnyOf(createCategory.fulfilled, updateCategory.fulfilled), (state, { payload }) => {
        const index = state.items.findIndex((c) => c.id === payload.id);
        if (index === -1) state.items.push(payload);
        else state.items[index] = payload;
      }),
});

export default categoriesSlice.reducer;
