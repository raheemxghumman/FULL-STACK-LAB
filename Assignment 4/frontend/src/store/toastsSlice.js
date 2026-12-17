import { createSlice, nanoid } from '@reduxjs/toolkit';

const toastsSlice = createSlice({
  name: 'toasts',
  initialState: [],
  reducers: {
    notify: {
      reducer: (state, { payload }) => [...state.slice(-2), payload], // at most three at a time
      prepare: (text, kind = 'success') => ({ payload: { id: nanoid(), text, kind } }),
    },
    dismiss: (state, { payload }) => state.filter((t) => t.id !== payload),
  },
});

export const { notify, dismiss } = toastsSlice.actions;
export default toastsSlice.reducer;
