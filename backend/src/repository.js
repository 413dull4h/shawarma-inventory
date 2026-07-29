import { randomUUID } from 'node:crypto';
import { getSql } from './db.js';

const mapIngredient = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  defaultUnit: row.default_unit,
  archived: row.archived,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapRequest = (row) => ({
  id: row.id,
  ingredientId: row.ingredient_id,
  quantity: row.quantity,
  unit: row.unit,
  urgency: row.urgency,
  status: row.status,
  note: row.note,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  completedAt: row.completed_at,
});

const mapSupplier = (row) => ({
  id: row.id,
  name: row.name,
  contactName: row.contact_name,
  phone: row.phone,
  notes: row.notes,
  active: row.active,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapPurchaseOrder = (row) => ({
  id: row.id,
  requestId: row.request_id,
  supplierId: row.supplier_id,
  orderedQuantity: row.ordered_quantity,
  receivedQuantity: row.received_quantity,
  unit: row.unit,
  unitPrice: row.unit_price,
  expectedDeliveryDate: row.expected_delivery_date,
  status: row.status,
  note: row.note,
  orderedBy: row.ordered_by,
  orderedAt: row.ordered_at,
  updatedAt: row.updated_at,
  receivedAt: row.received_at,
});

const mapPurchaseReceipt = (row) => ({
  id: row.id,
  orderId: row.order_id,
  quantity: row.quantity,
  note: row.note,
  receivedBy: row.received_by,
  receivedAt: row.received_at,
});

const mapUser = (row) => ({
  id: row.id,
  email: row.email,
  name: row.name,
  role: row.role,
  active: row.active,
  createdAt: row.created_at,
});

const mapActivity = (row) => ({
  id: row.id,
  userId: row.user_id,
  action: row.action,
  entityType: row.entity_type,
  entityId: row.entity_id,
  details: parseDetails(row.details),
  createdAt: row.created_at,
});

function parseDetails(value) {
  if (!value) return {};
  try {
    return JSON.parse(value);
  } catch {
    return { value };
  }
}

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function getRequestRow(sql, id) {
  const rows = await sql`SELECT id, ingredient_id, quantity, unit, urgency, status, note, created_by, created_at, updated_at, completed_at
    FROM requests WHERE id = ${id}`;
  return rows[0] ? mapRequest(rows[0]) : null;
}

async function saveRequest(sql, item) {
  await sql`UPSERT INTO requests (id, ingredient_id, quantity, unit, urgency, status, note, created_by, created_at, updated_at, completed_at)
    VALUES (${item.id}, ${item.ingredientId}, ${item.quantity}, ${item.unit}, ${item.urgency}, ${item.status}, ${item.note}, ${item.createdBy}, ${item.createdAt}, ${item.updatedAt}, ${item.completedAt})`;
}

async function getPurchaseOrderRow(sql, id) {
  const rows = await sql`SELECT id, request_id, supplier_id, ordered_quantity, received_quantity, unit, unit_price, expected_delivery_date, status, note, ordered_by, ordered_at, updated_at, received_at
    FROM purchase_orders WHERE id = ${id}`;
  return rows[0] ? mapPurchaseOrder(rows[0]) : null;
}

async function savePurchaseOrder(sql, item) {
  await sql`UPSERT INTO purchase_orders (id, request_id, supplier_id, ordered_quantity, received_quantity, unit, unit_price, expected_delivery_date, status, note, ordered_by, ordered_at, updated_at, received_at)
    VALUES (${item.id}, ${item.requestId}, ${item.supplierId}, ${item.orderedQuantity}, ${item.receivedQuantity}, ${item.unit}, ${item.unitPrice}, ${item.expectedDeliveryDate}, ${item.status}, ${item.note}, ${item.orderedBy}, ${item.orderedAt}, ${item.updatedAt}, ${item.receivedAt})`;
}

export async function healthCheck() {
  const sql = await getSql();
  await sql`SELECT 1 AS ok`;
  return { status: 'ok', database: 'connected', version: '0.5.0', checkedAt: new Date().toISOString() };
}

export async function listIngredients() {
  const sql = await getSql();
  const rows = await sql`SELECT id, name, category, default_unit, archived, created_by, created_at, updated_at
    FROM ingredients ORDER BY name`;
  return rows.map(mapIngredient);
}

export async function createIngredient(input, user) {
  const sql = await getSql();
  const duplicateRows = await sql`SELECT id FROM ingredients WHERE name = ${input.name} LIMIT 1`;
  if (duplicateRows[0]) throw makeError('An ingredient with this name already exists.', 409);

  const now = new Date().toISOString();
  const item = {
    id: randomUUID(),
    name: input.name,
    category: input.category || 'Other',
    defaultUnit: input.defaultUnit,
    archived: false,
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
  };
  await sql`UPSERT INTO ingredients (id, name, category, default_unit, archived, created_by, created_at, updated_at)
    VALUES (${item.id}, ${item.name}, ${item.category}, ${item.defaultUnit}, ${item.archived}, ${item.createdBy}, ${item.createdAt}, ${item.updatedAt})`;
  await logActivity(user.id, 'ingredient.created', 'ingredient', item.id, item);
  return item;
}

export async function setIngredientArchived(id, archived, user) {
  const sql = await getSql();
  const rows = await sql`SELECT id, name, category, default_unit, archived, created_by, created_at, updated_at
    FROM ingredients WHERE id = ${id}`;
  if (!rows[0]) return null;
  const item = mapIngredient(rows[0]);
  item.archived = archived;
  item.updatedAt = new Date().toISOString();
  await sql`UPSERT INTO ingredients (id, name, category, default_unit, archived, created_by, created_at, updated_at)
    VALUES (${item.id}, ${item.name}, ${item.category}, ${item.defaultUnit}, ${item.archived}, ${item.createdBy}, ${item.createdAt}, ${item.updatedAt})`;
  await logActivity(user.id, archived ? 'ingredient.archived' : 'ingredient.restored', 'ingredient', id, { archived });
  return item;
}

export async function listRequests() {
  const sql = await getSql();
  const rows = await sql`SELECT id, ingredient_id, quantity, unit, urgency, status, note, created_by, created_at, updated_at, completed_at
    FROM requests ORDER BY created_at DESC`;
  return rows.map(mapRequest);
}

export async function createRequest(input, user) {
  const sql = await getSql();
  const ingredientRows = await sql`SELECT id, archived FROM ingredients WHERE id = ${input.ingredientId}`;
  if (!ingredientRows[0] || ingredientRows[0].archived) throw makeError('The selected ingredient is unavailable.', 400);

  const now = new Date().toISOString();
  const item = {
    id: randomUUID(),
    ingredientId: input.ingredientId,
    quantity: input.quantity,
    unit: input.unit,
    urgency: input.urgency,
    status: 'needed',
    note: input.note || '',
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
    completedAt: '',
  };
  await saveRequest(sql, item);
  await logActivity(user.id, 'request.created', 'request', item.id, item);
  return item;
}

export async function updateRequest(id, patch, user) {
  const sql = await getSql();
  const item = await getRequestRow(sql, id);
  if (!item) return null;
  if (!['admin', 'super_admin'].includes(user.role) && item.createdBy !== user.id) throw makeError('You can edit only requests that you created.', 403);
  if (item.status !== 'needed') throw makeError('Only requests that have not been ordered can be edited.', 409);

  const before = { quantity: item.quantity, unit: item.unit, urgency: item.urgency, note: item.note };
  item.quantity = patch.quantity;
  item.unit = patch.unit;
  item.urgency = patch.urgency;
  item.note = patch.note;
  item.updatedAt = new Date().toISOString();
  await saveRequest(sql, item);
  await logActivity(user.id, 'request.edited', 'request', id, { before, after: patch });
  return item;
}

export async function updateRequestStatus(id, status, user) {
  const sql = await getSql();
  const item = await getRequestRow(sql, id);
  if (!item) return null;

  const allowed = (
    (item.status === 'needed' && status === 'cancelled' && ['admin', 'super_admin'].includes(user.role))
    || (item.status === 'received' && status === 'completed')
  );
  if (!allowed) throw makeError('This status change is not allowed.', 409);

  const previousStatus = item.status;
  item.status = status;
  item.updatedAt = new Date().toISOString();
  item.completedAt = status === 'completed' ? item.updatedAt : '';
  await saveRequest(sql, item);
  await logActivity(user.id, 'request.status_changed', 'request', id, { from: previousStatus, to: status });
  return item;
}

export async function deleteRequest(id, user) {
  const sql = await getSql();
  const rows = await sql`SELECT id FROM requests WHERE id = ${id}`;
  if (!rows[0]) return false;
  const purchaseOrders = await sql`SELECT id FROM purchase_orders WHERE request_id = ${id} LIMIT 1`;
  if (purchaseOrders[0]) throw makeError('Requests with purchase history cannot be deleted.', 409);
  await sql`DELETE FROM requests WHERE id = ${id}`;
  await logActivity(user.id, 'request.deleted', 'request', id, {});
  return true;
}

export async function listSuppliers() {
  const sql = await getSql();
  const rows = await sql`SELECT id, name, contact_name, phone, notes, active, created_by, created_at, updated_at
    FROM suppliers ORDER BY name`;
  return rows.map(mapSupplier);
}

export async function createSupplier(input, user) {
  const sql = await getSql();
  const duplicates = await sql`SELECT id FROM suppliers WHERE name = ${input.name} LIMIT 1`;
  if (duplicates[0]) throw makeError('A supplier with this name already exists.', 409);
  const now = new Date().toISOString();
  const item = {
    id: randomUUID(),
    name: input.name,
    contactName: input.contactName || '',
    phone: input.phone || '',
    notes: input.notes || '',
    active: true,
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
  };
  await sql`UPSERT INTO suppliers (id, name, contact_name, phone, notes, active, created_by, created_at, updated_at)
    VALUES (${item.id}, ${item.name}, ${item.contactName}, ${item.phone}, ${item.notes}, ${item.active}, ${item.createdBy}, ${item.createdAt}, ${item.updatedAt})`;
  await logActivity(user.id, 'supplier.created', 'supplier', item.id, item);
  return item;
}

export async function setSupplierActive(id, active, user) {
  const sql = await getSql();
  const rows = await sql`SELECT id, name, contact_name, phone, notes, active, created_by, created_at, updated_at
    FROM suppliers WHERE id = ${id}`;
  if (!rows[0]) return null;
  const item = mapSupplier(rows[0]);
  item.active = active;
  item.updatedAt = new Date().toISOString();
  await sql`UPSERT INTO suppliers (id, name, contact_name, phone, notes, active, created_by, created_at, updated_at)
    VALUES (${item.id}, ${item.name}, ${item.contactName}, ${item.phone}, ${item.notes}, ${item.active}, ${item.createdBy}, ${item.createdAt}, ${item.updatedAt})`;
  await logActivity(user.id, active ? 'supplier.enabled' : 'supplier.disabled', 'supplier', id, { active });
  return item;
}

export async function listPurchaseOrders() {
  const sql = await getSql();
  const rows = await sql`SELECT id, request_id, supplier_id, ordered_quantity, received_quantity, unit, unit_price, expected_delivery_date, status, note, ordered_by, ordered_at, updated_at, received_at
    FROM purchase_orders ORDER BY ordered_at DESC`;
  return rows.map(mapPurchaseOrder);
}

export async function listPurchaseReceipts() {
  const sql = await getSql();
  const rows = await sql`SELECT id, order_id, quantity, note, received_by, received_at
    FROM purchase_receipts ORDER BY received_at DESC`;
  return rows.map(mapPurchaseReceipt);
}

export async function createPurchaseOrder(input, user) {
  const sql = await getSql();
  const request = await getRequestRow(sql, input.requestId);
  if (!request) throw makeError('Request not found.', 404);
  if (request.status !== 'needed') throw makeError('Only needed requests can be ordered.', 409);

  const supplierRows = await sql`SELECT id, active FROM suppliers WHERE id = ${input.supplierId}`;
  if (!supplierRows[0] || !supplierRows[0].active) throw makeError('Choose an active supplier.', 400);
  const activeOrders = await sql`SELECT id FROM purchase_orders WHERE request_id = ${input.requestId} AND status != 'cancelled' LIMIT 1`;
  if (activeOrders[0]) throw makeError('This request already has an active purchase order.', 409);

  const now = new Date().toISOString();
  const item = {
    id: randomUUID(),
    requestId: input.requestId,
    supplierId: input.supplierId,
    orderedQuantity: input.orderedQuantity,
    receivedQuantity: 0,
    unit: request.unit,
    unitPrice: input.unitPrice,
    expectedDeliveryDate: input.expectedDeliveryDate,
    status: 'ordered',
    note: input.note || '',
    orderedBy: user.id,
    orderedAt: now,
    updatedAt: now,
    receivedAt: '',
  };
  await savePurchaseOrder(sql, item);
  request.status = 'ordered';
  request.updatedAt = now;
  await saveRequest(sql, request);
  await logActivity(user.id, 'purchase_order.created', 'purchase_order', item.id, item);
  return item;
}

export async function receivePurchaseOrder(id, input, user) {
  const sql = await getSql();
  const item = await getPurchaseOrderRow(sql, id);
  if (!item) return null;
  if (!['ordered', 'partially_received'].includes(item.status)) throw makeError('This order cannot receive more items.', 409);

  const remaining = item.orderedQuantity - item.receivedQuantity;
  if (input.quantity <= 0 || input.quantity > remaining) {
    throw makeError(`Received quantity must be between 0 and ${remaining}.`, 400);
  }

  const now = new Date().toISOString();
  item.receivedQuantity += input.quantity;
  const fullyReceived = item.receivedQuantity >= item.orderedQuantity;
  item.status = fullyReceived ? 'received' : 'partially_received';
  item.updatedAt = now;
  item.receivedAt = fullyReceived ? now : '';
  await savePurchaseOrder(sql, item);

  const receipt = {
    id: randomUUID(),
    orderId: id,
    quantity: input.quantity,
    note: input.note || '',
    receivedBy: user.id,
    receivedAt: now,
  };
  await sql`UPSERT INTO purchase_receipts (id, order_id, quantity, note, received_by, received_at)
    VALUES (${receipt.id}, ${receipt.orderId}, ${receipt.quantity}, ${receipt.note}, ${receipt.receivedBy}, ${receipt.receivedAt})`;

  if (fullyReceived) {
    const request = await getRequestRow(sql, item.requestId);
    if (request) {
      request.status = 'received';
      request.updatedAt = now;
      await saveRequest(sql, request);
    }
  }
  await logActivity(user.id, 'purchase_order.received', 'purchase_order', id, { quantity: input.quantity, fullyReceived });
  return { order: item, receipt };
}

export async function cancelPurchaseOrder(id, user) {
  const sql = await getSql();
  const item = await getPurchaseOrderRow(sql, id);
  if (!item) return null;
  if (!['ordered', 'partially_received'].includes(item.status)) throw makeError('This order cannot be cancelled.', 409);
  if (item.receivedQuantity > 0) throw makeError('An order with received items cannot be cancelled.', 409);

  item.status = 'cancelled';
  item.updatedAt = new Date().toISOString();
  await savePurchaseOrder(sql, item);
  const request = await getRequestRow(sql, item.requestId);
  if (request) {
    request.status = 'needed';
    request.updatedAt = item.updatedAt;
    await saveRequest(sql, request);
  }
  await logActivity(user.id, 'purchase_order.cancelled', 'purchase_order', id, {});
  return item;
}

export async function listUsers() {
  const sql = await getSql();
  const rows = await sql`SELECT id, email, name, role, active, created_at FROM users ORDER BY name`;
  return rows.map(mapUser);
}

export async function createManagedUser(input, actor) {
  const sql = await getSql();
  const existing = await sql`SELECT id FROM users WHERE id = ${input.id}`;
  if (existing[0]) throw makeError('This employee profile already exists.', 409);
  const item = {
    id: input.id,
    email: input.email,
    name: input.name,
    role: input.role,
    active: true,
    createdAt: new Date().toISOString(),
  };
  await sql`UPSERT INTO users (id, email, name, role, active, created_at)
    VALUES (${item.id}, ${item.email}, ${item.name}, ${item.role}, ${item.active}, ${item.createdAt})`;
  await logActivity(actor.id, 'user.created', 'user', item.id, { name: item.name, email: item.email, role: item.role });
  return item;
}

export async function updateManagedUser(id, patch, actor) {
  const sql = await getSql();
  const rows = await sql`SELECT id, email, name, role, active, created_at FROM users WHERE id = ${id}`;
  if (!rows[0]) return null;
  const item = mapUser(rows[0]);

  if (item.role === 'super_admin') throw makeError('The super administrator account is protected.', 403);
  if (id === actor.id && (patch.active === false || patch.role)) {
    throw makeError('You cannot disable or change your own role.', 400);
  }
  if (actor.role === 'admin') {
    if (item.role !== 'employee') throw makeError('Admins can manage employee accounts only.', 403);
    if (patch.role) throw makeError('Only a super administrator can change roles.', 403);
  }
  if (patch.role && actor.role !== 'super_admin') throw makeError('Only a super administrator can change roles.', 403);
  if (patch.role && !['employee', 'admin'].includes(patch.role)) throw makeError('Invalid role.', 400);

  const before = { role: item.role, active: item.active };
  if (typeof patch.active === 'boolean') item.active = patch.active;
  if (patch.role) item.role = patch.role;

  await sql`UPSERT INTO users (id, email, name, role, active, created_at)
    VALUES (${item.id}, ${item.email}, ${item.name}, ${item.role}, ${item.active}, ${item.createdAt})`;

  if (before.active !== item.active) {
    await logActivity(actor.id, item.active ? 'user.enabled' : 'user.disabled', 'user', id, { active: item.active });
  }
  if (before.role !== item.role) {
    await logActivity(actor.id, 'user.role_changed', 'user', id, { from: before.role, to: item.role });
  }
  return item;
}

export async function listActivityLogs() {
  const sql = await getSql();
  const rows = await sql`SELECT id, user_id, action, entity_type, entity_id, details, created_at
    FROM activity_logs ORDER BY created_at DESC LIMIT 200`;
  return rows.map(mapActivity);
}

async function logActivity(userId, action, entityType, entityId, details) {
  const sql = await getSql();
  await sql`UPSERT INTO activity_logs (id, user_id, action, entity_type, entity_id, details, created_at)
    VALUES (${randomUUID()}, ${userId}, ${action}, ${entityType}, ${entityId}, ${JSON.stringify(details)}, ${new Date().toISOString()})`;
}
