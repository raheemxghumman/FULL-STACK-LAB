import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { logout } from '../store/authSlice';
import { ROLE_LABELS } from '../utils/workflow';

const LINKS = {
  REQUESTER: [['/', 'Dashboard'], ['/requests', 'My requests'], ['/requests/new', 'Report a fault']],
  TECHNICIAN: [['/', 'Dashboard'], ['/requests', 'My jobs']],
  DISPATCHER: [['/', 'Dashboard'], ['/requests', 'All requests'], ['/technicians', 'Technicians'], ['/categories', 'Categories']],
};

/** Sidebar + page. On small screens the sidebar becomes a drawer opened from the top bar. */
export default function Layout() {
  const user = useSelector((s) => s.auth.user);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      {!menuOpen && (
        <header className="topbar">
          <button className="icon-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}>☰</button>
          <Link to="/" className="brand">FixFlow</Link>
        </header>
      )}
      {menuOpen && <button className="backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}

      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <Link to="/" className="brand">FixFlow</Link>
        <nav aria-label="Main">
          {LINKS[user.role].map(([to, label]) => (
            <NavLink key={to} to={to} end={to !== '/technicians' && to !== '/categories'}>{label}</NavLink>
          ))}
        </nav>
        <div className="account">
          <strong>{user.fullName}</strong>
          <span>{ROLE_LABELS[user.role]}</span>
          <button className="btn btn-ghost" onClick={() => dispatch(logout())}>Log out</button>
        </div>
      </aside>

      <main id="main"><Outlet /></main>
    </div>
  );
}
