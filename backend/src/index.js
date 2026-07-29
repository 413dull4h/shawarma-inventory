import { ensureUser, requireAdmin, requireSuperAdmin } from './auth.js';
import { createIdentityHubUser } from './identityHub.js';
import { assertString, fail, getMethod, getPath, ok, parseBody, response } from './http.js';
import {
  cancelPurchaseOrder,
  createIngredient,
  createPurchaseOrder,
  createRequest,
  createSupplier,
  deleteRequest,
  healthCheck,
  listActivityLogs,
  listIngredients,
  listPurchaseOrders,
  listPurchaseReceipts,
  listRequests,
  listSuppliers,
  listUsers,
  createManagedUser,
  updateManagedUser,
  receivePurchaseOrder,
  setIngredientArchived,
  setSupplierActive,
  updateRequest,
  updateRequestStatus,
} from './repository.js';

const urgencies = new Set(['emergency', 'today', 'tomorrow', 'day_after_tomorrow', 'in_a_week']);
const statuses = new Set(['needed', 'ordered', 'received', 'completed', 'cancelled']);

function requestInput(body) {
  const quantity = Number(body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    const error = new Error('Quantity must be greater than zero.');
    error.statusCode = 400;
    throw error;
  }
  if (!urgencies.has(body.urgency)) {
    const error = new Error('Invalid urgency.');
    error.statusCode = 400;
    throw error;
  }
  return {
    quantity,
    unit: assertString(body.unit, 'Unit', 20),
    urgency: body.urgency,
    note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '',
  };
}

function nonNegativeNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    const error = new Error(`${label} must be zero or greater.`);
    error.statusCode = 400;
    throw error;
  }
  return number;
}

function positiveNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    const error = new Error(`${label} must be greater than zero.`);
    error.statusCode = 400;
    throw error;
  }
  return number;
}

function deliveryDate(value) {
  const date = assertString(value, 'Expected delivery date', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const error = new Error('Expected delivery date must use YYYY-MM-DD.');
    error.statusCode = 400;
    throw error;
  }
  return date;
}

export async function handler(event, context) {
  const method = getMethod(event);
  if (method === 'OPTIONS') return response(204, {});

  try {
    const path = getPath(event).replace(/\/+$/, '') || '/';

    if (method === 'GET' && path === '/health') return ok(await healthCheck());

    const user = await ensureUser(event);

    if (method === 'GET' && path === '/me') return ok(user);
    if (method === 'GET' && path === '/ingredients') return ok(await listIngredients());

    if (method === 'POST' && path === '/ingredients') {
      const body = parseBody(event);
      return ok(await createIngredient({
        name: assertString(body.name, 'Ingredient name', 120),
        category: typeof body.category === 'string' ? body.category.trim().slice(0, 80) : 'Other',
        defaultUnit: assertString(body.defaultUnit, 'Unit', 20),
      }, user), 201);
    }

    const ingredientMatch = path.match(/^\/ingredients\/([^/]+)$/);
    if (method === 'PATCH' && ingredientMatch) {
      requireAdmin(user);
      const body = parseBody(event);
      if (typeof body.archived !== 'boolean') return fail(400, 'archived must be true or false.');
      const item = await setIngredientArchived(decodeURIComponent(ingredientMatch[1]), body.archived, user);
      return item ? ok(item) : fail(404, 'Ingredient not found.');
    }

    if (method === 'GET' && path === '/requests') return ok(await listRequests());

    if (method === 'POST' && path === '/requests') {
      const body = parseBody(event);
      return ok(await createRequest({
        ingredientId: assertString(body.ingredientId, 'Ingredient', 80),
        ...requestInput(body),
      }, user), 201);
    }

    const requestMatch = path.match(/^\/requests\/([^/]+)$/);
    if (method === 'PATCH' && requestMatch) {
      const body = parseBody(event);
      const id = decodeURIComponent(requestMatch[1]);
      if (typeof body.status === 'string') {
        if (!statuses.has(body.status)) return fail(400, 'Invalid request status.');
        const item = await updateRequestStatus(id, body.status, user);
        return item ? ok(item) : fail(404, 'Request not found.');
      }
      const item = await updateRequest(id, requestInput(body), user);
      return item ? ok(item) : fail(404, 'Request not found.');
    }

    if (method === 'DELETE' && requestMatch) {
      requireAdmin(user);
      const id = decodeURIComponent(requestMatch[1]);
      const deleted = await deleteRequest(id, user);
      return deleted ? ok({ id }) : fail(404, 'Request not found.');
    }

    if (method === 'GET' && path === '/suppliers') return ok(await listSuppliers());

    if (method === 'POST' && path === '/suppliers') {
      requireAdmin(user);
      const body = parseBody(event);
      return ok(await createSupplier({
        name: assertString(body.name, 'Supplier name', 120),
        contactName: typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 120) : '',
        phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 60) : '',
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '',
      }, user), 201);
    }

    const supplierMatch = path.match(/^\/suppliers\/([^/]+)$/);
    if (method === 'PATCH' && supplierMatch) {
      requireAdmin(user);
      const body = parseBody(event);
      if (typeof body.active !== 'boolean') return fail(400, 'active must be true or false.');
      const item = await setSupplierActive(decodeURIComponent(supplierMatch[1]), body.active, user);
      return item ? ok(item) : fail(404, 'Supplier not found.');
    }

    if (method === 'GET' && path === '/purchase-orders') return ok(await listPurchaseOrders());
    if (method === 'GET' && path === '/purchase-receipts') return ok(await listPurchaseReceipts());

    if (method === 'POST' && path === '/purchase-orders') {
      requireAdmin(user);
      const body = parseBody(event);
      return ok(await createPurchaseOrder({
        requestId: assertString(body.requestId, 'Request', 80),
        supplierId: assertString(body.supplierId, 'Supplier', 80),
        orderedQuantity: positiveNumber(body.orderedQuantity, 'Ordered quantity'),
        unitPrice: nonNegativeNumber(body.unitPrice, 'Unit price'),
        expectedDeliveryDate: deliveryDate(body.expectedDeliveryDate),
        note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '',
      }, user), 201);
    }

    const receiveMatch = path.match(/^\/purchase-orders\/([^/]+)\/receive$/);
    if (method === 'POST' && receiveMatch) {
      const body = parseBody(event);
      const result = await receivePurchaseOrder(decodeURIComponent(receiveMatch[1]), {
        quantity: positiveNumber(body.quantity, 'Received quantity'),
        note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '',
      }, user);
      return result ? ok(result) : fail(404, 'Purchase order not found.');
    }

    const orderMatch = path.match(/^\/purchase-orders\/([^/]+)$/);
    if (method === 'DELETE' && orderMatch) {
      requireAdmin(user);
      const item = await cancelPurchaseOrder(decodeURIComponent(orderMatch[1]), user);
      return item ? ok(item) : fail(404, 'Purchase order not found.');
    }

    if (method === 'GET' && path === '/users') {
      requireAdmin(user);
      return ok(await listUsers());
    }

    if (method === 'POST' && path === '/users') {
      requireSuperAdmin(user);
      const body = parseBody(event);
      const role = assertString(body.role, 'Role', 20);
      if (!['employee', 'admin'].includes(role)) return fail(400, 'Role must be employee or admin.');
      const input = {
        name: assertString(body.name, 'Full name', 120),
        email: assertString(body.email, 'Username / email', 254).toLowerCase(),
        password: assertString(body.password, 'Temporary password', 128),
        role,
      };
      if (!input.email.includes('@')) return fail(400, 'Username must use login@domain format.');
      if (input.password.length < 8) return fail(400, 'Temporary password must be at least 8 characters.');
      const identityUser = await createIdentityHubUser(input, context);
      return ok(await createManagedUser({ ...identityUser, role }, user), 201);
    }

    const userMatch = path.match(/^\/users\/([^/]+)$/);
    if (method === 'PATCH' && userMatch) {
      requireAdmin(user);
      const body = parseBody(event);
      const patch = {};
      if (typeof body.active === 'boolean') patch.active = body.active;
      if (typeof body.role === 'string') patch.role = body.role;
      if (!Object.keys(patch).length) return fail(400, 'Provide active or role.');
      const item = await updateManagedUser(decodeURIComponent(userMatch[1]), patch, user);
      return item ? ok(item) : fail(404, 'Employee profile not found.');
    }

    if (method === 'GET' && path === '/activity') {
      requireAdmin(user);
      return ok(await listActivityLogs(200));
    }

    return fail(404, 'Endpoint not found.');
  } catch (error) {
    console.error(error);
    return fail(error.statusCode || 500, error.statusCode ? error.message : 'Internal server error.');
  }
}
