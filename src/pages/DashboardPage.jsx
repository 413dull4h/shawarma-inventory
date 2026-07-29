import { Link } from 'react-router-dom';
import RequestCard from '../components/RequestCard.jsx';
import { useAppData } from '../context/AppDataContext.jsx';

const groups = [
  { key: 'emergency', title: 'Emergency now', subtitle: 'Buy immediately', icon: '!', className: 'urgency-emergency' },
  { key: 'today', title: 'Need today', subtitle: 'By the end of the day', icon: '●', className: 'urgency-today' },
  { key: 'tomorrow', title: 'Need tomorrow', subtitle: 'Prepare in advance', icon: '◐', className: 'urgency-tomorrow' },
  { key: 'day_after_tomorrow', title: 'Day after tomorrow', subtitle: 'Planned purchase', icon: '○', className: 'urgency-later' },
  { key: 'in_a_week', title: 'In a week', subtitle: 'Future purchase', icon: '7', className: 'urgency-week' },
];

export default function DashboardPage() {
  const { requests } = useAppData();
  const activeRequests = requests.filter((request) => !['completed', 'cancelled'].includes(request.status));
  const emergencyCount = activeRequests.filter((request) => request.urgency === 'emergency').length;
  const orderedCount = activeRequests.filter((request) => request.status === 'ordered').length;

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Ingredient requests</h1>
          <p className="muted">The most urgent requests are shown first.</p>
        </div>
        <Link className="button button-primary" to="/requests/new">+ New request</Link>
      </header>

      <section className="stats-grid">
        <div className="stat-card">
          <span>Active requests</span>
          <strong>{activeRequests.length}</strong>
        </div>
        <div className="stat-card danger">
          <span>Emergency now</span>
          <strong>{emergencyCount}</strong>
        </div>
        <div className="stat-card">
          <span>Already ordered</span>
          <strong>{orderedCount}</strong>
        </div>
      </section>

      <div className="urgency-grid">
        {groups.map((group) => {
          const groupRequests = activeRequests.filter((request) => request.urgency === group.key);
          return (
            <section key={group.key} className={`urgency-column ${group.className}`}>
              <header className="urgency-header">
                <div className="urgency-icon">{group.icon}</div>
                <div>
                  <h2>{group.title}</h2>
                  <p>{group.subtitle}</p>
                </div>
                <span className="count-pill">{groupRequests.length}</span>
              </header>

              <div className="request-list">
                {groupRequests.length ? (
                  groupRequests.map((request) => <RequestCard key={request.id} request={request} />)
                ) : (
                  <div className="empty-column">No active requests</div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
