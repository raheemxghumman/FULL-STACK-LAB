import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import { api, tokenStorage } from '../api/client';
import { apiThunk } from './apiThunk';

export const login = apiThunk('auth/login', async (credentials) => {
  const result = await api('/auth/login', { method: 'POST', body: credentials });
  tokenStorage.set(result.accessToken);
  return result.user;
});

/** Registration does not return a token, so a new account is logged in straight afterwards. */
export const register = apiThunk('auth/register', async (form) => {
  await api('/auth/register', { method: 'POST', body: form });
  const result = await api('/auth/login', { method: 'POST', body: { email: form.email, password: form.password } });
  tokenStorage.set(result.accessToken);
  return result.user;
});

/** After a page refresh only the token is left; this asks the API who it belongs to. */
export const restoreSession = apiThunk('auth/restore', () => api('/users/me'));

export const logout = (message) => (dispatch) => {
  tokenStorage.set(null);
  dispatch(loggedOut(message));
};

const authSlice = createSlice({
  name: 'auth',
  // status: guest | restoring | loggedIn | unreachable
  initialState: () => ({ user: null, status: tokenStorage.get() ? 'restoring' : 'guest', message: null, leftByChoice: false }),
  reducers: {
    loggedOut: (state, { payload }) => ({ user: null, status: 'guest', message: payload ?? null, leftByChoice: !payload }),
  },
  extraReducers: (builder) =>
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = 'restoring';
      })
      .addCase(restoreSession.rejected, (state, { payload }) => {
        // a 401 has already logged the user out (see main.jsx); anything else can be retried
        if (payload.status !== 401) state.status = 'unreachable';
      })
      .addMatcher(isAnyOf(login.fulfilled, register.fulfilled, restoreSession.fulfilled), (state, { payload }) => {
        state.user = payload;
        state.status = 'loggedIn';
        state.message = null;
      }),
});

export const { loggedOut } = authSlice.actions;
export default authSlice.reducer;
