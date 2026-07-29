import { useMemo, useState } from 'react';
import { useAppData } from '../context/AppDataContext.jsx';

const labels = {
  'ingredient.created': 'created an ingredient',
  'ingredient.archived': 'archived an ingredient',
  'ingredient.restored': 'restored an ingredient',
  'request.created': 'created a request',
  'request.edited': 'edited a request',
  'request.status_changed': 'changed request status',
  'request.deleted': 'deleted a request',
  'user.created': 'created an employee account',
  'user.role_changed': 'changed an employee role',
  'user.enabled': 'enabled an employee',
  'user.disabled': 'disabled an employee',
  'supplier.created': 'created a supplier',
  'supplier.enabled': 'enabled a supplier',
  'supplier.disabled': 'disabled a supplier',
  'purchase_order.created': 'created a purchase order',
  'purchase_order.received': 'recorded a delivery',
  'purchase_order.cancelled': 'cancelled a purchase order',
};

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export default function ActivityPage() {
  const { activities, users, ingredients, requests, suppliers, purchaseOrders } = useAppData();
  const [filter, setFilter] = useState('all');

  const filtered = useMemo(
    () => activities.filter((item) => filter === 'all' || item.entityType === filter),
    [activities, filter],
  );

  function entityName(item) {
    if (item.entityType === 'ingredient') return ingredients.find((ingredient) => ingredient.id === item.entityId)?.name || item.details?.name || 'Ingredient';
    if (item.entityType === 'user') return users.find((person) => person.id === item.entityId)?.name || 'Employee';
    if (item.entityType === 'supplier') return suppliers.find((supplier) => supplier.id === item.entityId)?.name || item.details?.name || 'Supplier';
    if (item.entityType === 'purchase_order') {
      const order = purchaseOrders.find((entry) => entry.id === item.entityId);
      const request = requests.find((entry) => entry.id === order?.requestId);
      return ingredients.find((ingredient) => ingredient.id === request?.ingredientId)?.name || 'Purchase order';
    }
    if (item.entityType === 'request') {
      const request = requests.find((entry) => entry.id === item.entityId);
      return ingredients.find((ingredient) => ingredient.id === request?.ingredientId)?.name || 'Request';
    }
    return item.entityType;
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin only</p>
          <h1>Activity log</h1>
          <p className="muted">A permanent record of important changes made by the team.</p>
        </div>
      </header>

      <section className="panel">
        <div className="toolbar">
          <div className="segmented-control">
            {['all', 'request', 'ingredient', 'supplier', 'purchase_order', 'user'].map((value) => (
              <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>
                {value === 'all' ? 'All' : value === 'purchase_order' ? 'Purchases' : `${value[0].toUpperCase()}${value.slice(1)}s`}
              </button>
            ))}
          </div>
        </div>

        {filtered.length ? (
          <div className="activity-list">
            {filtered.map((item) => {
              const actor = users.find((person) => person.id === item.userId);
              return (
                <article className="activity-row" key={item.id}>
                  <div className="avatar small-avatar">{(actor?.name || '?').slice(0, 1)}</div>
                  <div className="activity-copy">
                    <p><strong>{actor?.name || 'Unknown user'}</strong> {labels[item.action] || item.action}: <strong>{entityName(item)}</strong></p>
                    <span>{formatDate(item.createdAt)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state large">
            <strong>No activity yet</strong>
            <span>New changes will be recorded automatically.</span>
          </div>
        )}
      </section>
    </div>
  );
}
