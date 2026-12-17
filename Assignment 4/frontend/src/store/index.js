import { combineReducers, configureStore } from '@reduxjs/toolkit';
import auth, { loggedOut } from './authSlice';
import categories from './categoriesSlice';
import reports from './reportsSlice';
import requests from './requestsSlice';
import toasts from './toastsSlice';

const combined = combineReducers({ auth, categories, reports, requests, toasts });

/** Logging out clears every slice, so the next user never sees the previous user's data. */
const rootReducer = (state, action) =>
  combined(loggedOut.match(action) ? { auth: state.auth } : state, action);

export const createStore = () => configureStore({ reducer: rootReducer });
