import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Link, Route, Routes } from 'react-router-dom';
import { tokenStorage } from './api/client';
import Layout from './components/Layout';
import { GuestOnly, RequireAuth, RequireRole } from './components/RouteGuards';
import Toasts from './components/Toasts';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import { CategoriesPage, TechniciansPage } from './pages/DispatcherPages';
import RequestDetailsPage from './pages/RequestDetailsPage';
import { EditRequestPage, NewRequestPage } from './pages/RequestFormPages';
import RequestsPage from './pages/RequestsPage';
import { restoreSession } from './store/authSlice';

export default function App() {
  const dispatch = useDispatch();
  useEffect(() => {
    if (tokenStorage.get()) dispatch(restoreSession());
  }, [dispatch]);

  return (
    <>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="requests/:id" element={<RequestDetailsPage />} />
            <Route element={<RequireRole role="REQUESTER" />}>
              <Route path="requests/new" element={<NewRequestPage />} />
              <Route path="requests/:id/edit" element={<EditRequestPage />} />
            </Route>
            <Route element={<RequireRole role="DISPATCHER" />}>
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="technicians" element={<TechniciansPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
      <Toasts />
    </>
  );
}

const NotFound = () => (
  <div className="center-page">
    <h1>Page not found</h1>
    <p>There is nothing at this address.</p>
    <Link className="btn btn-primary" to="/">Go to the dashboard</Link>
  </div>
);
