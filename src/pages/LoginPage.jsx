import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, loading, authError, isCloudAuth, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('owner@shawarma.local');
  const [password, setPassword] = useState('owner123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <div className="route-loading">Checking session…</div>;
  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await login(email, password, location.state?.from || '/dashboard');
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (!result.redirecting) navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (caught) {
      setError(caught.message || 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function useDemo(role) {
    if (role === 'super_admin') {
      setEmail('owner@shawarma.local');
      setPassword('owner123');
    } else if (role === 'admin') {
      setEmail('admin@shawarma.local');
      setPassword('admin123');
    } else {
      setEmail('employee@shawarma.local');
      setPassword('employee123');
    }
  }

  return (
    <div className="login-page">
      <section className="login-panel">
        <div className="login-brand">
          <div className="brand-mark large">S</div>
          <div>
            <h1>Shawarma Stock</h1>
            <p>Simple ingredient requests for your team</p>
          </div>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div>
            <p className="eyebrow">Team login</p>
            <h2>Welcome</h2>
            <p className="muted">
              {isCloudAuth ? 'Sign in with your shop employee account.' : 'Demo mode uses local test accounts.'}
            </p>
          </div>

          {isCloudAuth ? (
            <div className="cloud-login-box">
              <strong>Yandex Identity Hub</strong>
              <span>Secure login using Authorization Code Flow with PKCE.</span>
            </div>
          ) : (
            <>
              <label>
                Email
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </label>

              <label>
                Password
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              </label>
            </>
          )}

          {(error || authError) && <div className="form-error">{error || authError}</div>}

          <button className="button button-primary full" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : isCloudAuth ? 'Sign in with Identity Hub' : 'Sign in'}
          </button>

          {!isCloudAuth && (
            <div className="demo-switcher">
              <button type="button" onClick={() => useDemo('super_admin')}>Demo: super admin</button>
              <button type="button" onClick={() => useDemo('admin')}>Demo: admin</button>
              <button type="button" onClick={() => useDemo('employee')}>Demo: employee</button>
            </div>
          )}
        </form>
      </section>

      <aside className="login-visual">
        <div className="visual-card emergency-card">
          <span className="visual-badge">Emergency</span>
          <strong>Chicken</strong>
          <p>15 kg · needed now</p>
        </div>
        <div className="visual-card today-card">
          <span className="visual-badge">Today</span>
          <strong>Lavash</strong>
          <p>120 pcs · ordered</p>
        </div>
        <div className="visual-caption">
          <strong>The most important items stay on top</strong>
          <span>Employees add requests, admins manage operations, and the super admin controls team roles.</span>
        </div>
      </aside>
    </div>
  );
}
