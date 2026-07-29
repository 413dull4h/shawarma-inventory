import { useMemo, useState } from 'react';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const statusLabels = {
  needed: 'Needed',
  ordered: 'Ordered',
  received: 'Received',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const urgencyOptions = [
  { value: 'emergency', label: 'Emergency now' },
  { value: 'today', label: 'Need today' },
  { value: 'tomorrow', label: 'Need tomorrow' },
  { value: 'day_after_tomorrow', label: 'Day after tomorrow' },
  { value: 'in_a_week', label: 'In a week' },
];

const unitOptions = ['kg', 'g', 'L', 'ml', 'pcs', 'packs', 'boxes', 'bottles'];
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 });

function formatRelativeTime(dateString) {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(dateString).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(dateString));
}

function formatDate(dateString) {
  if (!dateString) return 'Not set';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(`${dateString}T00:00:00`));
}

function defaultDeliveryDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

export default function RequestCard({ request, compact = false }) {
  const { user } = useAuth();
  const {
    ingredients,
    users,
    suppliers,
    purchaseOrders,
    editRequest,
    updateRequestStatus,
    deleteRequest,
    placePurchaseOrder,
    receivePurchaseOrder,
    cancelPurchaseOrder,
  } = useAppData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [form, setForm] = useState({
    quantity: request.quantity,
    unit: request.unit,
    urgency: request.urgency,
    note: request.note || '',
  });

  const activeSuppliers = suppliers.filter((supplier) => supplier.active);
  const [orderForm, setOrderForm] = useState({
    supplierId: activeSuppliers[0]?.id || '',
    orderedQuantity: request.quantity,
    unitPrice: '',
    expectedDeliveryDate: defaultDeliveryDate(),
    note: '',
  });
  const order = useMemo(
    () => purchaseOrders.find((item) => item.requestId === request.id && item.status !== 'cancelled')
      || purchaseOrders.find((item) => item.requestId === request.id),
    [purchaseOrders, request.id],
  );
  const remaining = order ? Math.max(0, order.orderedQuantity - order.receivedQuantity) : 0;
  const [receiptForm, setReceiptForm] = useState({ quantity: remaining || '', note: '' });

  const ingredient = ingredients.find((item) => item.id === request.ingredientId);
  const creator = users.find((item) => item.id === request.createdBy) || (request.createdBy === user.id ? user : null);
  const supplier = order ? suppliers.find((item) => item.id === order.supplierId) : null;
  const isOpen = !['completed', 'cancelled'].includes(request.status);
  const canEdit = !compact && request.status === 'needed' && (['admin', 'super_admin'].includes(user.role) || request.createdBy === user.id);
  const isOverdue = order
    && ['ordered', 'partially_received'].includes(order.status)
    && order.expectedDeliveryDate
    && order.expectedDeliveryDate < new Date().toISOString().slice(0, 10);

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (caught) {
      setError(caught.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(event) {
    event.preventDefault();
    const quantity = Number(form.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    await run(async () => {
      await editRequest(request.id, { ...form, quantity });
      setEditing(false);
    });
  }

  async function submitOrder(event) {
    event.preventDefault();
    const orderedQuantity = Number(orderForm.orderedQuantity);
    const unitPrice = Number(orderForm.unitPrice);
    if (!orderForm.supplierId) return setError('Choose a supplier.');
    if (!Number.isFinite(orderedQuantity) || orderedQuantity <= 0) return setError('Ordered quantity must be greater than zero.');
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return setError('Unit price cannot be negative.');
    if (!orderForm.expectedDeliveryDate) return setError('Choose an expected delivery date.');
    await run(async () => {
      await placePurchaseOrder(request.id, { ...orderForm, orderedQuantity, unitPrice });
      setOrdering(false);
    });
  }

  async function submitReceipt(event) {
    event.preventDefault();
    const quantity = Number(receiptForm.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > remaining) {
      setError(`Enter a quantity between 0 and ${remaining}.`);
      return;
    }
    await run(async () => {
      await receivePurchaseOrder(order.id, { ...receiptForm, quantity });
      setReceiving(false);
      setReceiptForm({ quantity: '', note: '' });
    });
  }

  function cancelEdit() {
    setForm({ quantity: request.quantity, unit: request.unit, urgency: request.urgency, note: request.note || '' });
    setError('');
    setEditing(false);
  }

  return (
    <article className={`request-card${compact ? ' compact' : ''}${isOverdue ? ' overdue-card' : ''}`}>
      <div className="request-card-top">
        <div>
          <h3>{ingredient?.name ?? 'Deleted ingredient'}</h3>
          <p className="quantity">{request.quantity} {request.unit}</p>
        </div>
        <div className="status-stack">
          {isOverdue && <span className="overdue-badge">Overdue</span>}
          <span className={`status status-${request.status}`}>{statusLabels[request.status]}</span>
        </div>
      </div>

      {editing ? (
        <form className="request-edit-form" onSubmit={saveEdit}>
          <div className="request-edit-row">
            <label>
              Quantity
              <input type="number" min="0.01" step="0.01" value={form.quantity}
                onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))} required />
            </label>
            <label>
              Unit
              <select value={form.unit} onChange={(event) => setForm((current) => ({ ...current, unit: event.target.value }))}>
                {unitOptions.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
              </select>
            </label>
          </div>
          <label>
            When needed
            <select value={form.urgency} onChange={(event) => setForm((current) => ({ ...current, urgency: event.target.value }))}>
              {urgencyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label>
            Note
            <textarea rows="2" maxLength="500" value={form.note}
              onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} />
          </label>
          <div className="request-edit-actions">
            <button className="button button-primary small" type="submit" disabled={busy}>Save</button>
            <button className="button button-ghost small" type="button" disabled={busy} onClick={cancelEdit}>Cancel</button>
          </div>
        </form>
      ) : request.note ? <p className="request-note">{request.note}</p> : null}

      {order && order.status !== 'cancelled' && (
        <div className="purchase-summary">
          <div className="purchase-summary-head">
            <strong>{supplier?.name || 'Supplier'}</strong>
            <span>{money.format(order.unitPrice * order.orderedQuantity)}</span>
          </div>
          <div className="delivery-progress" aria-label={`${order.receivedQuantity} of ${order.orderedQuantity} received`}>
            <span style={{ width: `${Math.min(100, (order.receivedQuantity / order.orderedQuantity) * 100)}%` }} />
          </div>
          <div className="purchase-summary-meta">
            <span>{order.receivedQuantity} / {order.orderedQuantity} {order.unit} received</span>
            <span>Expected {formatDate(order.expectedDeliveryDate)}</span>
          </div>
        </div>
      )}

      {ordering && (
        <form className="purchase-form" onSubmit={submitOrder}>
          <h4>Create purchase order</h4>
          {!activeSuppliers.length ? (
            <p className="card-error">Add an active supplier on the Purchasing page first.</p>
          ) : (
            <>
              <label>
                Supplier
                <select value={orderForm.supplierId}
                  onChange={(event) => setOrderForm((current) => ({ ...current, supplierId: event.target.value }))} required>
                  <option value="">Choose supplier</option>
                  {activeSuppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <div className="request-edit-row">
                <label>
                  Order quantity
                  <input type="number" min="0.01" step="0.01" value={orderForm.orderedQuantity}
                    onChange={(event) => setOrderForm((current) => ({ ...current, orderedQuantity: event.target.value }))} required />
                </label>
                <label>
                  Price per {request.unit}, ₽
                  <input type="number" min="0" step="0.01" value={orderForm.unitPrice}
                    onChange={(event) => setOrderForm((current) => ({ ...current, unitPrice: event.target.value }))} required />
                </label>
              </div>
              <label>
                Expected delivery
                <input type="date" value={orderForm.expectedDeliveryDate}
                  onChange={(event) => setOrderForm((current) => ({ ...current, expectedDeliveryDate: event.target.value }))} required />
              </label>
              <label>
                Purchase note
                <textarea rows="2" maxLength="500" value={orderForm.note}
                  onChange={(event) => setOrderForm((current) => ({ ...current, note: event.target.value }))} />
              </label>
              <div className="request-edit-actions">
                <button className="button button-primary small" type="submit" disabled={busy}>Place order</button>
                <button className="button button-ghost small" type="button" disabled={busy} onClick={() => setOrdering(false)}>Close</button>
              </div>
            </>
          )}
        </form>
      )}

      {receiving && order && (
        <form className="purchase-form" onSubmit={submitReceipt}>
          <h4>Receive delivery</h4>
          <p className="muted small-copy">Remaining: {remaining} {order.unit}</p>
          <label>
            Quantity received
            <input type="number" min="0.01" max={remaining} step="0.01" value={receiptForm.quantity}
              onChange={(event) => setReceiptForm((current) => ({ ...current, quantity: event.target.value }))} required />
          </label>
          <label>
            Delivery note
            <textarea rows="2" maxLength="500" value={receiptForm.note}
              onChange={(event) => setReceiptForm((current) => ({ ...current, note: event.target.value }))} />
          </label>
          <div className="request-edit-actions">
            <button className="button button-primary small" type="submit" disabled={busy}>Save receipt</button>
            <button className="button button-ghost small" type="button" disabled={busy} onClick={() => setReceiving(false)}>Close</button>
          </div>
        </form>
      )}

      <div className="request-meta">
        <span>{creator?.name ?? 'Team member'}</span><span>•</span><span>{formatRelativeTime(request.createdAt)}</span>
      </div>

      {error && <p className="card-error">{error}</p>}

      {!compact && !editing && !ordering && !receiving && (
        <div className="request-actions">
          {canEdit && <button className="button button-ghost small" disabled={busy} onClick={() => setEditing(true)}>Edit</button>}
          {['admin', 'super_admin'].includes(user.role) && request.status === 'needed' && (
            <button className="button button-secondary small" disabled={busy || !activeSuppliers.length}
              onClick={() => setOrdering(true)}>Create order</button>
          )}
          {order && ['ordered', 'partially_received'].includes(order.status) && (
            <button className="button button-secondary small" disabled={busy} onClick={() => {
              setReceiptForm({ quantity: remaining, note: '' });
              setReceiving(true);
            }}>Receive delivery</button>
          )}
          {request.status === 'received' && (
            <button className="button button-secondary small" disabled={busy}
              onClick={() => run(() => updateRequestStatus(request.id, 'completed'))}>Complete</button>
          )}
          {['admin', 'super_admin'].includes(user.role) && order && order.status === 'ordered' && order.receivedQuantity === 0 && (
            <button className="button button-ghost small" disabled={busy}
              onClick={() => run(() => cancelPurchaseOrder(order.id))}>Cancel order</button>
          )}
          {['admin', 'super_admin'].includes(user.role) && isOpen && request.status !== 'received' && (!order || order.status === 'cancelled') && (
            <button className="button button-ghost small" disabled={busy}
              onClick={() => run(() => updateRequestStatus(request.id, 'cancelled'))}>Cancel request</button>
          )}
          {['admin', 'super_admin'].includes(user.role) && !order && (
            <button className="button button-danger-ghost small" disabled={busy}
              onClick={() => run(() => deleteRequest(request.id))}>Delete</button>
          )}
        </div>
      )}
    </article>
  );
}
