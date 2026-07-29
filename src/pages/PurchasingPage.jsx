import { useMemo, useState } from 'react';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const urgencyRank = {
  emergency: 0,
  today: 1,
  tomorrow: 2,
  day_after_tomorrow: 3,
  in_a_week: 4,
};

const urgencyLabels = {
  emergency: 'Emergency now',
  today: 'Need today',
  tomorrow: 'Need tomorrow',
  day_after_tomorrow: 'Day after tomorrow',
  in_a_week: 'In a week',
};

const orderStatusLabels = {
  ordered: 'Ordered',
  partially_received: 'Partially received',
  received: 'Received',
  cancelled: 'Cancelled',
};

function parseDate(dateString) {
  return dateString ? new Date(`${dateString}T00:00:00`) : null;
}

function formatDate(dateString) {
  const date = parseDate(dateString);
  return date ? dateFormat.format(date) : 'Not set';
}

export default function PurchasingPage() {
  const { user } = useAuth();
  const {
    ingredients,
    requests,
    suppliers,
    purchaseOrders,
    purchaseReceipts,
    addSupplier,
    updateSupplierActive,
  } = useAppData();
  const [tab, setTab] = useState('orders');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [supplierForm, setSupplierForm] = useState({ name: '', contactName: '', phone: '', notes: '' });

  const today = new Date().toISOString().slice(0, 10);
  const activeOrders = purchaseOrders.filter((order) => ['ordered', 'partially_received'].includes(order.status));
  const overdueOrders = activeOrders.filter((order) => order.expectedDeliveryDate && order.expectedDeliveryDate < today);
  const receivedSpend = purchaseOrders
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + (order.receivedQuantity * order.unitPrice), 0);
  const committedSpend = activeOrders.reduce(
    (sum, order) => sum + ((order.orderedQuantity - order.receivedQuantity) * order.unitPrice),
    0,
  );

  const shoppingList = useMemo(() => requests
    .filter((request) => request.status === 'needed')
    .sort((a, b) => (urgencyRank[a.urgency] ?? 99) - (urgencyRank[b.urgency] ?? 99)), [requests]);

  const purchaseHistory = purchaseOrders
    .filter((order) => ['received', 'cancelled'].includes(order.status))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  function ingredientName(requestId) {
    const request = requests.find((item) => item.id === requestId);
    return ingredients.find((item) => item.id === request?.ingredientId)?.name || 'Unknown ingredient';
  }

  function requestFor(order) {
    return requests.find((request) => request.id === order.requestId);
  }

  function supplierName(supplierId) {
    return suppliers.find((supplier) => supplier.id === supplierId)?.name || 'Unknown supplier';
  }

  async function submitSupplier(event) {
    event.preventDefault();
    setError('');
    if (!supplierForm.name.trim()) return setError('Supplier name is required.');
    setBusyId('new-supplier');
    try {
      await addSupplier(supplierForm);
      setSupplierForm({ name: '', contactName: '', phone: '', notes: '' });
    } catch (caught) {
      setError(caught.message || 'Could not create supplier.');
    } finally {
      setBusyId('');
    }
  }

  async function toggleSupplier(supplier) {
    setError('');
    setBusyId(supplier.id);
    try {
      await updateSupplierActive(supplier.id, !supplier.active);
    } catch (caught) {
      setError(caught.message || 'Could not update supplier.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="page-stack purchasing-page">
      <header className="page-header no-print">
        <div>
          <p className="eyebrow">Purchasing</p>
          <h1>Orders and suppliers</h1>
          <p className="muted">Track buying, delivery progress, costs, and overdue orders.</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => window.print()}>
          Print shopping list
        </button>
      </header>

      <section className="stats-grid no-print">
        <div className="stat-card">
          <span>Active orders</span>
          <strong>{activeOrders.length}</strong>
        </div>
        <div className={`stat-card${overdueOrders.length ? ' danger' : ''}`}>
          <span>Overdue deliveries</span>
          <strong>{overdueOrders.length}</strong>
        </div>
        <div className="stat-card">
          <span>Received value</span>
          <strong className="money-stat">{money.format(receivedSpend)}</strong>
        </div>
        <div className="stat-card">
          <span>Still committed</span>
          <strong className="money-stat">{money.format(committedSpend)}</strong>
        </div>
      </section>

      <div className="purchasing-tabs no-print" role="tablist" aria-label="Purchasing sections">
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>Active orders</button>
        <button className={tab === 'shopping' ? 'active' : ''} onClick={() => setTab('shopping')}>Shopping list</button>
        <button className={tab === 'suppliers' ? 'active' : ''} onClick={() => setTab('suppliers')}>Suppliers</button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Purchase history</button>
      </div>

      {error && <div className="inline-alert no-print">{error}</div>}

      {tab === 'orders' && (
        <section className="panel no-print">
          <div className="panel-heading">
            <div>
              <h2>Active purchase orders</h2>
              <p>Receive partial deliveries from the request cards on the dashboard.</p>
            </div>
          </div>

          {activeOrders.length ? (
            <div className="purchase-table-wrap">
              <table className="purchase-table">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Supplier</th>
                    <th>Progress</th>
                    <th>Expected</th>
                    <th>Value</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeOrders.map((order) => {
                    const overdue = order.expectedDeliveryDate && order.expectedDeliveryDate < today;
                    const percent = Math.min(100, (order.receivedQuantity / order.orderedQuantity) * 100);
                    return (
                      <tr key={order.id} className={overdue ? 'overdue-row' : ''}>
                        <td>
                          <strong>{ingredientName(order.requestId)}</strong>
                          <span>{order.orderedQuantity} {order.unit}</span>
                        </td>
                        <td>{supplierName(order.supplierId)}</td>
                        <td>
                          <div className="table-progress"><span style={{ width: `${percent}%` }} /></div>
                          <small>{order.receivedQuantity} of {order.orderedQuantity} received</small>
                        </td>
                        <td>
                          {formatDate(order.expectedDeliveryDate)}
                          {overdue && <span className="overdue-inline">Overdue</span>}
                        </td>
                        <td>{money.format(order.orderedQuantity * order.unitPrice)}</td>
                        <td><span className={`purchase-status purchase-status-${order.status}`}>{orderStatusLabels[order.status]}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state large">
              <strong>No active orders</strong>
              <span>Create an order from a needed request on the dashboard.</span>
            </div>
          )}
        </section>
      )}

      {tab === 'shopping' && (
        <section className="panel no-print">
          <div className="panel-heading">
            <div>
              <h2>Unordered shopping list</h2>
              <p>These requests still need a purchase order.</p>
            </div>
            <button className="button button-secondary" type="button" onClick={() => window.print()}>Print</button>
          </div>
          <ShoppingList requests={shoppingList} ingredients={ingredients} />
        </section>
      )}

      {tab === 'suppliers' && (
        <div className="supplier-layout no-print">
          {['admin', 'super_admin'].includes(user.role) && (
            <section className="panel supplier-form-panel">
              <div className="panel-heading">
                <div>
                  <h2>Add supplier</h2>
                  <p>Only administrators can change the supplier directory.</p>
                </div>
              </div>
              <form className="stacked-form" onSubmit={submitSupplier}>
                <label>
                  Supplier name
                  <input value={supplierForm.name} maxLength="120"
                    onChange={(event) => setSupplierForm((current) => ({ ...current, name: event.target.value }))} required />
                </label>
                <label>
                  Contact person
                  <input value={supplierForm.contactName} maxLength="120"
                    onChange={(event) => setSupplierForm((current) => ({ ...current, contactName: event.target.value }))} />
                </label>
                <label>
                  Phone
                  <input value={supplierForm.phone} maxLength="60"
                    onChange={(event) => setSupplierForm((current) => ({ ...current, phone: event.target.value }))} />
                </label>
                <label>
                  Notes
                  <textarea rows="3" maxLength="500" value={supplierForm.notes}
                    onChange={(event) => setSupplierForm((current) => ({ ...current, notes: event.target.value }))} />
                </label>
                <button className="button button-primary" type="submit" disabled={busyId === 'new-supplier'}>
                  Add supplier
                </button>
              </form>
            </section>
          )}

          <section className="panel supplier-list-panel">
            <div className="panel-heading">
              <div>
                <h2>Supplier directory</h2>
                <p>{suppliers.filter((supplier) => supplier.active).length} active suppliers</p>
              </div>
            </div>
            <div className="supplier-grid">
              {suppliers.map((supplier) => (
                <article className={`supplier-card${supplier.active ? '' : ' inactive'}`} key={supplier.id}>
                  <div className="supplier-card-head">
                    <div>
                      <h3>{supplier.name}</h3>
                      <span>{supplier.active ? 'Active' : 'Inactive'}</span>
                    </div>
                    {['admin', 'super_admin'].includes(user.role) && (
                      <button className="button button-ghost small" type="button" disabled={busyId === supplier.id}
                        onClick={() => toggleSupplier(supplier)}>
                        {supplier.active ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </div>
                  {supplier.contactName && <p><strong>Contact:</strong> {supplier.contactName}</p>}
                  {supplier.phone && <p><strong>Phone:</strong> {supplier.phone}</p>}
                  {supplier.notes && <p className="muted">{supplier.notes}</p>}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'history' && (
        <section className="panel no-print">
          <div className="panel-heading">
            <div>
              <h2>Purchase history</h2>
              <p>Fully received and cancelled purchase orders.</p>
            </div>
          </div>
          {purchaseHistory.length ? (
            <div className="purchase-history-list">
              {purchaseHistory.map((order) => {
                const receipts = purchaseReceipts.filter((receipt) => receipt.orderId === order.id);
                return (
                  <article className="purchase-history-card" key={order.id}>
                    <div>
                      <h3>{ingredientName(order.requestId)}</h3>
                      <p>{supplierName(order.supplierId)} · {order.orderedQuantity} {order.unit}</p>
                    </div>
                    <div className="purchase-history-value">
                      <strong>{money.format(order.receivedQuantity * order.unitPrice)}</strong>
                      <span>{orderStatusLabels[order.status]}</span>
                    </div>
                    <div className="purchase-history-details">
                      <span>Ordered {dateFormat.format(new Date(order.orderedAt))}</span>
                      <span>{receipts.length} receipt{receipts.length === 1 ? '' : 's'}</span>
                      {order.receivedAt && <span>Received {dateFormat.format(new Date(order.receivedAt))}</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state large">
              <strong>No purchase history</strong>
              <span>Completed deliveries will appear here.</span>
            </div>
          )}
        </section>
      )}

      <section className="print-shopping-list">
        <div className="print-list-header">
          <div>
            <p>SHAWARMA STOCK</p>
            <h1>Shopping list</h1>
          </div>
          <span>{dateFormat.format(new Date())}</span>
        </div>
        <ShoppingList requests={shoppingList} ingredients={ingredients} printable />
        <div className="print-signature">Purchased by: ____________________</div>
      </section>
    </div>
  );
}

function ShoppingList({ requests, ingredients, printable = false }) {
  if (!requests.length) {
    return <div className="empty-state large"><strong>Nothing to buy</strong><span>All active requests are already ordered.</span></div>;
  }

  return (
    <div className={`shopping-list${printable ? ' printable' : ''}`}>
      {requests.map((request) => {
        const ingredient = ingredients.find((item) => item.id === request.ingredientId);
        return (
          <div className="shopping-list-row" key={request.id}>
            <span className="shopping-check">□</span>
            <div>
              <strong>{ingredient?.name || 'Unknown ingredient'}</strong>
              {request.note && <small>{request.note}</small>}
            </div>
            <span className={`shopping-urgency shopping-urgency-${request.urgency}`}>{urgencyLabels[request.urgency]}</span>
            <strong>{request.quantity} {request.unit}</strong>
          </div>
        );
      })}
    </div>
  );
}
