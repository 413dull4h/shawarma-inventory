import { appConfig } from '../config.js';
import {
  demoUsers,
  initialIngredients,
  initialPurchaseOrders,
  initialPurchaseReceipts,
  initialRequests,
  initialSuppliers,
} from '../data/mockData.js';

const KEYS = {
  ingredients: 'shawarma-stage5-ingredients',
  requests: 'shawarma-stage5-requests',
  users: 'shawarma-stage5-users',
  activity: 'shawarma-stage5-activity',
  suppliers: 'shawarma-stage5-suppliers',
  purchaseOrders: 'shawarma-stage5-purchase-orders',
  purchaseReceipts: 'shawarma-stage5-purchase-receipts',
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function read(key, fallback) {
  const stored = localStorage.getItem(key);
  if (!stored) {
    localStorage.setItem(key, JSON.stringify(fallback));
    return clone(fallback);
  }
  try {
    return JSON.parse(stored);
  } catch {
    localStorage.setItem(key, JSON.stringify(fallback));
    return clone(fallback);
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  return clone(value);
}

function safeUser(user) {
  if (!user) return null;
  const { password: _password, ...safe } = user;
  return safe;
}

function getStoredActor(actor) {
  if (!actor?.id) throw new Error('You must sign in.');
  const stored = read(KEYS.users, demoUsers).find((item) => item.id === actor.id);
  if (!stored?.active) throw new Error('This employee account is disabled.');
  return stored;
}

function isAdminRole(role) {
  return role === 'admin' || role === 'super_admin';
}

function requireAdmin(actor) {
  const stored = getStoredActor(actor);
  if (!isAdminRole(stored.role)) throw new Error('Administrator access is required.');
  return stored;
}

function requireSuperAdmin(actor) {
  const stored = getStoredActor(actor);
  if (stored.role !== 'super_admin') throw new Error('Super administrator access is required.');
  return stored;
}

function addActivity(userId, action, entityType, entityId, details = {}) {
  const items = read(KEYS.activity, []);
  const item = {
    id: crypto.randomUUID(),
    userId,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  };
  write(KEYS.activity, [item, ...items].slice(0, 500));
  return item;
}

function updateStoredRequest(id, patch) {
  const requests = read(KEYS.requests, initialRequests);
  const now = new Date().toISOString();
  const next = requests.map((item) => item.id === id ? { ...item, ...patch, updatedAt: now } : item);
  write(KEYS.requests, next);
  return next.find((item) => item.id === id);
}

export async function authenticateDemoUser(email, password) {
  const users = read(KEYS.users, demoUsers);
  const match = users.find(
    (candidate) =>
      candidate.email.toLowerCase() === email.trim().toLowerCase() &&
      candidate.password === password &&
      candidate.active,
  );
  return safeUser(match);
}

const localApi = {
  async health() {
    return { status: 'ok', database: 'browser storage', version: '0.5.0', checkedAt: new Date().toISOString() };
  },
  async me(actor) {
    return safeUser(getStoredActor(actor));
  },
  async listIngredients(actor) {
    getStoredActor(actor);
    return read(KEYS.ingredients, initialIngredients);
  },
  async createIngredient(input, actor) {
    const storedActor = getStoredActor(actor);
    const items = read(KEYS.ingredients, initialIngredients);
    if (items.some((item) => item.name.toLowerCase() === input.name.trim().toLowerCase())) {
      throw new Error('An ingredient with this name already exists.');
    }
    const now = new Date().toISOString();
    const item = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      category: input.category.trim() || 'Other',
      defaultUnit: input.defaultUnit,
      archived: false,
      createdBy: storedActor.id,
      createdAt: now,
      updatedAt: now,
    };
    write(KEYS.ingredients, [...items, item]);
    addActivity(storedActor.id, 'ingredient.created', 'ingredient', item.id, item);
    return item;
  },
  async setIngredientArchived(id, archived, actor) {
    const storedActor = requireAdmin(actor);
    const items = read(KEYS.ingredients, initialIngredients);
    const now = new Date().toISOString();
    const next = items.map((item) => (item.id === id ? { ...item, archived, updatedAt: now } : item));
    const updated = next.find((item) => item.id === id);
    if (!updated) throw new Error('Ingredient not found.');
    write(KEYS.ingredients, next);
    addActivity(storedActor.id, archived ? 'ingredient.archived' : 'ingredient.restored', 'ingredient', id, { archived });
    return updated;
  },
  async listRequests(actor) {
    getStoredActor(actor);
    return read(KEYS.requests, initialRequests);
  },
  async createRequest(input, actor) {
    const storedActor = getStoredActor(actor);
    const requests = read(KEYS.requests, initialRequests);
    const ingredients = read(KEYS.ingredients, initialIngredients);
    if (!ingredients.some((item) => item.id === input.ingredientId && !item.archived)) {
      throw new Error('The selected ingredient is unavailable.');
    }
    const now = new Date().toISOString();
    const request = {
      id: crypto.randomUUID(),
      ingredientId: input.ingredientId,
      quantity: Number(input.quantity),
      unit: input.unit,
      urgency: input.urgency,
      status: 'needed',
      note: input.note.trim(),
      createdBy: storedActor.id,
      createdAt: now,
      updatedAt: now,
      completedAt: '',
    };
    write(KEYS.requests, [request, ...requests]);
    addActivity(storedActor.id, 'request.created', 'request', request.id, request);
    return request;
  },
  async updateRequest(id, input, actor) {
    const storedActor = getStoredActor(actor);
    const requests = read(KEYS.requests, initialRequests);
    const existing = requests.find((item) => item.id === id);
    if (!existing) throw new Error('Request not found.');
    if (!isAdminRole(storedActor.role) && existing.createdBy !== storedActor.id) {
      throw new Error('You can edit only requests that you created.');
    }
    if (existing.status !== 'needed') {
      throw new Error('Only requests that have not been ordered can be edited.');
    }
    const before = { quantity: existing.quantity, unit: existing.unit, urgency: existing.urgency, note: existing.note };
    const now = new Date().toISOString();
    const next = requests.map((item) => item.id === id ? {
      ...item,
      quantity: Number(input.quantity),
      unit: input.unit,
      urgency: input.urgency,
      note: input.note.trim(),
      updatedAt: now,
    } : item);
    write(KEYS.requests, next);
    addActivity(storedActor.id, 'request.edited', 'request', id, { before, after: input });
    return next.find((item) => item.id === id);
  },
  async updateRequestStatus(id, status, actor) {
    const storedActor = getStoredActor(actor);
    const requests = read(KEYS.requests, initialRequests);
    const existing = requests.find((item) => item.id === id);
    if (!existing) throw new Error('Request not found.');
    const allowed = (
      (existing.status === 'needed' && status === 'cancelled' && isAdminRole(storedActor.role))
      || (existing.status === 'received' && status === 'completed')
    );
    if (!allowed) throw new Error('This status change is not allowed.');
    const now = new Date().toISOString();
    const next = requests.map((request) => request.id === id ? {
      ...request,
      status,
      updatedAt: now,
      completedAt: status === 'completed' ? now : '',
    } : request);
    write(KEYS.requests, next);
    addActivity(storedActor.id, 'request.status_changed', 'request', id, { from: existing.status, to: status });
    return next.find((request) => request.id === id);
  },
  async deleteRequest(id, actor) {
    const storedActor = requireAdmin(actor);
    const requests = read(KEYS.requests, initialRequests);
    if (!requests.some((request) => request.id === id)) throw new Error('Request not found.');
    const purchaseOrder = read(KEYS.purchaseOrders, initialPurchaseOrders)
      .find((order) => order.requestId === id);
    if (purchaseOrder) throw new Error('Requests with purchase history cannot be deleted.');
    write(KEYS.requests, requests.filter((request) => request.id !== id));
    addActivity(storedActor.id, 'request.deleted', 'request', id, {});
    return { id };
  },
  async listSuppliers(actor) {
    getStoredActor(actor);
    return read(KEYS.suppliers, initialSuppliers);
  },
  async createSupplier(input, actor) {
    const storedActor = requireAdmin(actor);
    const suppliers = read(KEYS.suppliers, initialSuppliers);
    if (suppliers.some((supplier) => supplier.name.toLowerCase() === input.name.trim().toLowerCase())) {
      throw new Error('A supplier with this name already exists.');
    }
    const now = new Date().toISOString();
    const supplier = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      contactName: input.contactName?.trim() || '',
      phone: input.phone?.trim() || '',
      notes: input.notes?.trim() || '',
      active: true,
      createdBy: storedActor.id,
      createdAt: now,
      updatedAt: now,
    };
    write(KEYS.suppliers, [...suppliers, supplier]);
    addActivity(storedActor.id, 'supplier.created', 'supplier', supplier.id, supplier);
    return supplier;
  },
  async setSupplierActive(id, active, actor) {
    const storedActor = requireAdmin(actor);
    const suppliers = read(KEYS.suppliers, initialSuppliers);
    const now = new Date().toISOString();
    const next = suppliers.map((supplier) => supplier.id === id ? { ...supplier, active, updatedAt: now } : supplier);
    const updated = next.find((supplier) => supplier.id === id);
    if (!updated) throw new Error('Supplier not found.');
    write(KEYS.suppliers, next);
    addActivity(storedActor.id, active ? 'supplier.enabled' : 'supplier.disabled', 'supplier', id, { active });
    return updated;
  },
  async listPurchaseOrders(actor) {
    getStoredActor(actor);
    return read(KEYS.purchaseOrders, initialPurchaseOrders);
  },
  async listPurchaseReceipts(actor) {
    getStoredActor(actor);
    return read(KEYS.purchaseReceipts, initialPurchaseReceipts);
  },
  async createPurchaseOrder(requestId, input, actor) {
    const storedActor = requireAdmin(actor);
    const requests = read(KEYS.requests, initialRequests);
    const request = requests.find((item) => item.id === requestId);
    if (!request) throw new Error('Request not found.');
    if (request.status !== 'needed') throw new Error('Only needed requests can be ordered.');
    const supplier = read(KEYS.suppliers, initialSuppliers).find((item) => item.id === input.supplierId && item.active);
    if (!supplier) throw new Error('Choose an active supplier.');
    const orders = read(KEYS.purchaseOrders, initialPurchaseOrders);
    if (orders.some((order) => order.requestId === requestId && order.status !== 'cancelled')) {
      throw new Error('This request already has an active purchase order.');
    }
    const now = new Date().toISOString();
    const order = {
      id: crypto.randomUUID(),
      requestId,
      supplierId: input.supplierId,
      orderedQuantity: Number(input.orderedQuantity),
      receivedQuantity: 0,
      unit: request.unit,
      unitPrice: Number(input.unitPrice),
      expectedDeliveryDate: input.expectedDeliveryDate,
      status: 'ordered',
      note: input.note?.trim() || '',
      orderedBy: storedActor.id,
      orderedAt: now,
      updatedAt: now,
      receivedAt: '',
    };
    write(KEYS.purchaseOrders, [order, ...orders]);
    updateStoredRequest(requestId, { status: 'ordered' });
    addActivity(storedActor.id, 'purchase_order.created', 'purchase_order', order.id, order);
    return order;
  },
  async receivePurchaseOrder(orderId, input, actor) {
    const storedActor = getStoredActor(actor);
    const orders = read(KEYS.purchaseOrders, initialPurchaseOrders);
    const existing = orders.find((order) => order.id === orderId);
    if (!existing) throw new Error('Purchase order not found.');
    if (!['ordered', 'partially_received'].includes(existing.status)) throw new Error('This order cannot receive more items.');
    const quantity = Number(input.quantity);
    const remaining = existing.orderedQuantity - existing.receivedQuantity;
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > remaining) {
      throw new Error(`Received quantity must be between 0 and ${remaining}.`);
    }
    const now = new Date().toISOString();
    const receivedQuantity = existing.receivedQuantity + quantity;
    const fullyReceived = receivedQuantity >= existing.orderedQuantity;
    const updated = {
      ...existing,
      receivedQuantity,
      status: fullyReceived ? 'received' : 'partially_received',
      updatedAt: now,
      receivedAt: fullyReceived ? now : '',
    };
    write(KEYS.purchaseOrders, orders.map((order) => order.id === orderId ? updated : order));
    const receipt = {
      id: crypto.randomUUID(),
      orderId,
      quantity,
      note: input.note?.trim() || '',
      receivedBy: storedActor.id,
      receivedAt: now,
    };
    const receipts = read(KEYS.purchaseReceipts, initialPurchaseReceipts);
    write(KEYS.purchaseReceipts, [receipt, ...receipts]);
    if (fullyReceived) updateStoredRequest(existing.requestId, { status: 'received' });
    addActivity(storedActor.id, 'purchase_order.received', 'purchase_order', orderId, { quantity, fullyReceived });
    return { order: updated, receipt };
  },
  async cancelPurchaseOrder(orderId, actor) {
    const storedActor = requireAdmin(actor);
    const orders = read(KEYS.purchaseOrders, initialPurchaseOrders);
    const existing = orders.find((order) => order.id === orderId);
    if (!existing) throw new Error('Purchase order not found.');
    if (!['ordered', 'partially_received'].includes(existing.status)) throw new Error('This order cannot be cancelled.');
    if (existing.receivedQuantity > 0) throw new Error('An order with received items cannot be cancelled.');
    const now = new Date().toISOString();
    const updated = { ...existing, status: 'cancelled', updatedAt: now };
    write(KEYS.purchaseOrders, orders.map((order) => order.id === orderId ? updated : order));
    updateStoredRequest(existing.requestId, { status: 'needed' });
    addActivity(storedActor.id, 'purchase_order.cancelled', 'purchase_order', orderId, {});
    return updated;
  },
  async listUsers(actor) {
    requireAdmin(actor);
    return read(KEYS.users, demoUsers).map(safeUser);
  },
  async createUser(input, actor) {
    const storedActor = requireSuperAdmin(actor);
    const users = read(KEYS.users, demoUsers);
    const email = input.email.trim().toLowerCase();
    if (users.some((item) => item.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    if (!['employee', 'admin'].includes(input.role)) throw new Error('Invalid role.');
    const item = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email,
      password: input.password,
      role: input.role,
      active: true,
      createdAt: new Date().toISOString(),
    };
    write(KEYS.users, [...users, item]);
    addActivity(storedActor.id, 'user.created', 'user', item.id, { name: item.name, email, role: item.role });
    return safeUser(item);
  },
  async updateUser(id, patch, actor) {
    const storedActor = requireAdmin(actor);
    const users = read(KEYS.users, demoUsers);
    const target = users.find((item) => item.id === id);
    if (!target) throw new Error('Employee profile not found.');
    if (target.role === 'super_admin') throw new Error('The super administrator account is protected.');
    if (id === storedActor.id && (patch.active === false || patch.role)) {
      throw new Error('You cannot disable or change your own role.');
    }
    if (storedActor.role === 'admin') {
      if (target.role !== 'employee') throw new Error('Admins can manage employee accounts only.');
      if (patch.role) throw new Error('Only a super administrator can change roles.');
    }
    if (patch.role && storedActor.role !== 'super_admin') throw new Error('Only a super administrator can change roles.');
    if (patch.role && !['employee', 'admin'].includes(patch.role)) throw new Error('Invalid role.');
    const next = users.map((item) => item.id === id ? {
      ...item,
      ...(typeof patch.active === 'boolean' ? { active: patch.active } : {}),
      ...(patch.role ? { role: patch.role } : {}),
    } : item);
    const updated = next.find((item) => item.id === id);
    write(KEYS.users, next);
    if (typeof patch.active === 'boolean' && patch.active !== target.active) {
      addActivity(storedActor.id, patch.active ? 'user.enabled' : 'user.disabled', 'user', id, { active: patch.active });
    }
    if (patch.role && patch.role !== target.role) {
      addActivity(storedActor.id, 'user.role_changed', 'user', id, { from: target.role, to: patch.role });
    }
    return safeUser(updated);
  },
  async listActivity(actor) {
    requireAdmin(actor);
    return read(KEYS.activity, []);
  },
  async reset(actor) {
    requireAdmin(actor);
    write(KEYS.ingredients, initialIngredients);
    write(KEYS.requests, initialRequests);
    write(KEYS.users, demoUsers);
    write(KEYS.activity, []);
    write(KEYS.suppliers, initialSuppliers);
    write(KEYS.purchaseOrders, initialPurchaseOrders);
    write(KEYS.purchaseReceipts, initialPurchaseReceipts);
  },
};

async function remoteRequest(path, options = {}, authenticated = true) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (authenticated) {
    const { getApiToken } = await import('./authService.js');
    const token = await getApiToken();
    if (!token) throw new Error('Your session has expired. Please sign in again.');
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${appConfig.apiBaseUrl}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed with status ${response.status}.`);
  return body.data;
}

const remoteApi = {
  health: () => remoteRequest('/health', {}, false),
  me: () => remoteRequest('/me'),
  listIngredients: () => remoteRequest('/ingredients'),
  createIngredient: (input) => remoteRequest('/ingredients', { method: 'POST', body: JSON.stringify(input) }),
  setIngredientArchived: (id, archived) => remoteRequest(`/ingredients/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ archived }),
  }),
  listRequests: () => remoteRequest('/requests'),
  createRequest: (input) => remoteRequest('/requests', { method: 'POST', body: JSON.stringify(input) }),
  updateRequest: (id, input) => remoteRequest(`/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  updateRequestStatus: (id, status) => remoteRequest(`/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ status }),
  }),
  deleteRequest: (id) => remoteRequest(`/requests/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listSuppliers: () => remoteRequest('/suppliers'),
  createSupplier: (input) => remoteRequest('/suppliers', { method: 'POST', body: JSON.stringify(input) }),
  setSupplierActive: (id, active) => remoteRequest(`/suppliers/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ active }),
  }),
  listPurchaseOrders: () => remoteRequest('/purchase-orders'),
  listPurchaseReceipts: () => remoteRequest('/purchase-receipts'),
  createPurchaseOrder: (requestId, input) => remoteRequest('/purchase-orders', {
    method: 'POST', body: JSON.stringify({ requestId, ...input }),
  }),
  receivePurchaseOrder: (orderId, input) => remoteRequest(`/purchase-orders/${encodeURIComponent(orderId)}/receive`, {
    method: 'POST', body: JSON.stringify(input),
  }),
  cancelPurchaseOrder: (orderId) => remoteRequest(`/purchase-orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' }),
  listUsers: () => remoteRequest('/users'),
  createUser: (input) => remoteRequest('/users', { method: 'POST', body: JSON.stringify(input) }),
  updateUser: (id, patch) => remoteRequest(`/users/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(patch),
  }),
  listActivity: () => remoteRequest('/activity'),
  reset: async () => { throw new Error('Reset is available only in demo mode.'); },
};

export const dataApi = appConfig.isCloud ? remoteApi : localApi;
