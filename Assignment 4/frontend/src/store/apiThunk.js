import { createAsyncThunk } from '@reduxjs/toolkit';

/**
 * createAsyncThunk for API calls. A failed call is rejected with a plain { status, messages } object,
 * because Redux state must be serialisable and an Error object is not.
 */
export const apiThunk = (type, call) =>
  createAsyncThunk(type, async (arg, thunkApi) => {
    try {
      return await call(arg, thunkApi);
    } catch (err) {
      return thunkApi.rejectWithValue({ status: err.status ?? 0, messages: err.messages ?? [err.message] });
    }
  });
