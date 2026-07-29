import { useMemo, useState } from 'react';
import { appConfig } from '../config.js';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function roleLabel(role) {
  if (role === 'super_admin') return 'Super admin';
  if (role === 'admin') return 'Admin';
  return 'Employee';
}

const emptyForm = { name: '', email: '', password: '', role: 'employee' };

export default function AdminPage() {
  const { user } = useAuth();
  const {
    ingredients,
    requests,
    suppliers,
    purchaseOrders,
    users,
    systemHealth,
    addUser,
    updateUser,
    resetDemoData,
  } = useAppData();
  const [form, setForm] = useState(emptyForm);
  const [busyId, setBusyId] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isSuperAdmin = user.role === 'super_admin';

  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => {
      const rank = { super_admin: 0, admin: 1, employee: 2 };
      return (rank[a.role] - rank[b.role]) || a.name.localeCompare(b.name);
    }),
    [users],
  );

  async function createEmployee(event) {
    event.preventDefault();
    setCreating(true);
    setError('');
    setMessage('');
    try {
      await addUser(form);
      setMessage(`${form.name} was created as ${roleLabel(form.role).toLowerCase()}. Give the temporary password to the employee securely.`);
      setForm(emptyForm);
    } catch (caught) {
      setError(caught.message || 'Could not create the employee.');
    } finally {
      setCreating(false);
    }
  }

  function canToggle(item) {
    if (item.id === user.id || item.role === 'super_admin') return false;
    if (isSuperAdmin) return true;
    return item.role === 'employee';
  }

  async function toggleUser(item) {
    setBusyId(item.id);
    setError('');
    setMessage('');
    try {
      await updateUser(item.id, { active: !item.active });
    } catch (caught) {
      setError(caught.message || 'Could not update the employee.');
    } finally {
      setBusyId('');
    }
  }

  async function changeRole(item, role) {
    setBusyId(item.id);
    setError('');
    setMessage('');
    try {
      await updateUser(item.id, { role });
      setMessage(`${item.name} is now ${roleLabel(role).toLowerCase()}.`);
    } catch (caught) {
      setError(caught.message || 'Could not change the role.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin area</p>
          <h1>Team and access</h1>
          <p className="muted">
            Admins manage operations. Only the super admin can create accounts or promote an employee to admin.
          </p>
        </div>
      </header>

      {error && <div className="form-error">{error}</div>}
      {message && <div className="form-success">{message}</div>}

      {isSuperAdmin && (
        <section className="panel team-create-panel">
          <div className="panel-heading">
            <div>
              <h2>Create employee account</h2>
              <p>
                {appConfig.isCloud
                  ? 'Creates a local user in your Yandex Identity Hub user pool and an app profile.'
                  : 'Creates a complete local demo account in this browser.'}
              </p>
            </div>
            <span className="role-pill role-super">Super admin only</span>
          </div>

          <form className="team-create-form" onSubmit={createEmployee}>
            <label>
              Full name
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Employee name"
                maxLength={120}
                required
              />
            </label>
            <label>
              Username / email
              <input
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="employee@your-pool-domain"
                maxLength={254}
                required
              />
            </label>
            <label>
              Temporary password
              <input
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder="At least 8 characters"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
              />
            </label>
            <label>
              App role
              <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <button className="button button-primary" type="submit" disabled={creating}>
              {creating ? 'Creating…' : 'Create account'}
            </button>
          </form>
          {appConfig.isCloud && (
            <p className="inline-note">
              Online creation requires <code>USERPOOL_ID</code> and a function service account with the Yandex Identity Hub user-pool administrator permission.
            </p>
          )}
        </section>
      )}

      <section className="admin-grid">
        <div className="panel team-list-panel">
          <div className="panel-heading">
            <div>
              <h2>Team members</h2>
              <p>Disable access without deleting history. Super-admin accounts are protected.</p>
            </div>
          </div>
          <div className="user-list">
            {sortedUsers.map((item) => (
              <div className={`user-row user-row-stage5${item.active ? '' : ' disabled-user'}`} key={item.id}>
                <div className="avatar">{item.name.slice(0, 1)}</div>
                <div className="user-row-copy">
                  <strong>{item.name}</strong>
                  <span>{item.email}</span>
                </div>
                <span className={`role-pill role-${item.role}`}>{roleLabel(item.role)}</span>
                <span className={`account-state ${item.active ? 'active' : 'disabled'}`}>{item.active ? 'Active' : 'Disabled'}</span>

                {isSuperAdmin && item.role !== 'super_admin' && item.id !== user.id ? (
                  <select
                    className="role-select"
                    value={item.role}
                    disabled={busyId === item.id}
                    onChange={(event) => changeRole(item, event.target.value)}
                    aria-label={`Role for ${item.name}`}
                  >
                    <option value="employee">Employee</option>
                    <option value="admin">Admin</option>
                  </select>
                ) : <span className="role-lock">{item.role === 'super_admin' ? 'Protected' : ''}</span>}

                <button
                  className={`button small ${item.active ? 'button-danger-ghost' : 'button-secondary'}`}
                  disabled={busyId === item.id || !canToggle(item)}
                  onClick={() => toggleUser(item)}
                  title={!canToggle(item) ? 'This account cannot be changed by your role' : ''}
                >
                  {busyId === item.id ? 'Saving…' : item.active ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
            {!users.length && <div className="empty-state">No employee profiles found yet.</div>}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2>System status</h2>
              <p>{appConfig.isCloud ? 'Online Yandex API and YDB mode.' : 'Local demo adapter.'}</p>
            </div>
          </div>
          <dl className="summary-list">
            <div><dt>Mode</dt><dd>{appConfig.isCloud ? 'Online' : 'Demo'}</dd></div>
            <div><dt>Ingredients</dt><dd>{ingredients.length}</dd></div>
            <div><dt>Requests</dt><dd>{requests.length}</dd></div>
            <div><dt>Archived</dt><dd>{ingredients.filter((item) => item.archived).length}</dd></div>
            <div><dt>Suppliers</dt><dd>{suppliers.length}</dd></div>
            <div><dt>Purchase orders</dt><dd>{purchaseOrders.length}</dd></div>
            <div><dt>API</dt><dd className="health-ok">{systemHealth?.status || 'Checking'}</dd></div>
            <div><dt>Database</dt><dd>{systemHealth?.database || 'Checking'}</dd></div>
          </dl>
          {!appConfig.isCloud && (
            <button className="button button-danger-ghost" onClick={resetDemoData}>Reset demo data</button>
          )}
        </div>
      </section>

      <section className="panel roadmap-panel">
        <span className="roadmap-number">05</span>
        <div>
          <h2>Roles and online deployment</h2>
          <p>Employee creation, protected super-admin powers, role promotion, and Yandex Identity Hub online-account provisioning are included.</p>
        </div>
      </section>
    </div>
  );
}
