import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/600.css';
import './styles/app.css';
import { setUnauthorizedHandler } from './api/client';
import App from './App';
import { createStore } from './store';
import { logout } from './store/authSlice';

const store = createStore();
setUnauthorizedHandler(() => store.dispatch(logout('Your session has ended. Please log in again.')));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
