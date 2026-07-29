import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const baseLinks = [
  { to: '/dashboard', label: 'Requests', icon: '▦' },
  { to: '/ingredients', label: 'Ingredients', icon: '◫' },
  { to: '/requests/new', label: 'New request', icon: '+' },
  { to: '/history', label: 'History', icon: '↺' },
  { to: '/purchasing', label: 'Purchasing', icon: '₽' },
];

function roleLabel(role) {
  if (role === 'super_admin') return 'Super administrator';
  if (role === 'admin') return 'Administrator';
  return 'Employee';
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { loading, error, refresh } = useAppData();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin' || user.role === 'super_admin';
  const links = isAdmin
    ? [...baseLinks, { to: '/activity', label: 'Activity', icon: '≡' }, { to: '/admin', label: 'Team & admin', icon: '⚙' }]
    : baseLinks;

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>Shawarma Stock</strong>
            <span>Internal system</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <span className="nav-icon">{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">{user.name.slice(0, 1)}</div>
          <div className="user-copy">
            <strong>{user.name}</strong>
            <span>{roleLabel(user.role)}</span>
          </div>
          <button className="icon-button" onClick={handleLogout} title="Sign out" aria-label="Sign out">↪</button>
        </div>
      </aside>

      <main className="main-content">
        {loading && <div className="sync-banner">Syncing data…</div>}
        {error && (
          <div className="sync-banner error-banner">
            <span>{error}</span>
            <button type="button" onClick={() => refresh()}>Try again</button>
          </div>
        )}
        <Outlet />
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {baseLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `mobile-link${isActive ? ' active' : ''}`}
          >
            <span>{link.icon}</span>
            <small>{link.label}</small>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
