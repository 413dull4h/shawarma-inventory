import { useState } from 'react';
import RequestCard from '../components/RequestCard.jsx';
import { useAppData } from '../context/AppDataContext.jsx';

export default function HistoryPage() {
  const { requests } = useAppData();
  const [filter, setFilter] = useState('all');
  const history = requests
    .filter((request) => ['completed', 'cancelled'].includes(request.status))
    .filter((request) => filter === 'all' || request.status === filter);

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Archive</p>
          <h1>Request history</h1>
          <p className="muted">Completed and cancelled requests are stored here.</p>
        </div>
      </header>

      <section className="panel">
        <div className="toolbar">
          <div className="segmented-control">
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button>
            <button className={filter === 'completed' ? 'active' : ''} onClick={() => setFilter('completed')}>Completed</button>
            <button className={filter === 'cancelled' ? 'active' : ''} onClick={() => setFilter('cancelled')}>Cancelled</button>
          </div>
        </div>

        {history.length ? (
          <div className="history-grid">
            {history.map((request) => <RequestCard key={request.id} request={request} compact />)}
          </div>
        ) : (
          <div className="empty-state large">
            <strong>History is empty</strong>
            <span>Complete a request on the dashboard and it will appear here.</span>
          </div>
        )}
      </section>
    </div>
  );
}
