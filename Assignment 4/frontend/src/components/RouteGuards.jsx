import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { logout, restoreSession } from '../store/authSlice';
import { Loading } from './ui';

/** Pages inside need a logged-in user. The wanted address is remembered for after the login. */
export function RequireAuth() {
  const { status, leftByChoice } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const location = useLocation();
  if (status === 'restoring') return <Loading label="Opening FixFlow…" />;
  if (status === 'unreachable') {
    return (
      <div className="center-page">
        <h1>The server cannot be reached</h1>
        <p>You are still logged in. Start the backend, then try again.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => dispatch(restoreSession())}>Try again</button>
          <button className="btn" onClick={() => dispatch(logout())}>Log out</button>
        </div>
      </div>
    );
  }
  if (status !== 'loggedIn') {
    // after a deliberate log out the next user starts at the dashboard, not on the previous user's page
    const from = leftByChoice ? undefined : location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <Outlet />;
}

/** Login and register are only for visitors. */
export function GuestOnly() {
  const status = useSelector((s) => s.auth.status);
  const location = useLocation();
  if (status === 'restoring') return <Loading label="Opening FixFlow…" />;
  if (status === 'loggedIn') return <Navigate to={location.state?.from ?? '/'} replace />;
  return <Outlet />;
}

/** Pages for one role only. The API checks the role again on every call. */
export function RequireRole({ role }) {
  const user = useSelector((s) => s.auth.user);
  if (user.role === role) return <Outlet />;
  return (
    <div className="center-page">
      <h1>This page is not for your account</h1>
      <p>Only a {role.toLowerCase()} can open it.</p>
    </div>
  );
}
