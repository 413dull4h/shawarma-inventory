import { getSql } from './db.js';

function parseGroups(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
}

function parseList(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function devClaims(event) {
  if (process.env.ALLOW_DEV_AUTH !== 'true') return null;
  const headers = event.headers || {};
  const get = (name) => headers[name] || headers[name.toLowerCase()] || '';
  const id = get('x-dev-user-id');
  if (!id) return null;
  return {
    sub: id,
    email: get('x-dev-user-email') || `${id}@local.test`,
    name: get('x-dev-user-name') || id,
    groups: get('x-dev-user-groups'),
  };
}

export function getClaims(event) {
  return event.requestContext?.authorizer?.jwt?.claims || devClaims(event);
}

function hasBootstrapRole(claims, subjectsEnv, groupEnv, defaultGroup) {
  const subjects = parseList(process.env[subjectsEnv]);
  const group = process.env[groupEnv] || defaultGroup;
  return subjects.includes(claims.sub) || parseGroups(claims.groups).includes(group);
}

function isBootstrapSuperAdmin(claims) {
  return hasBootstrapRole(claims, 'SUPER_ADMIN_SUBJECTS', 'SUPER_ADMIN_GROUP', 'shawarma-super-admins');
}

function isBootstrapAdmin(claims) {
  return hasBootstrapRole(claims, 'ADMIN_SUBJECTS', 'ADMIN_GROUP', 'shawarma-admins');
}

export async function ensureUser(event) {
  const claims = getClaims(event);
  if (!claims?.sub) {
    const error = new Error('Authentication is required.');
    error.statusCode = 401;
    throw error;
  }

  const sql = await getSql();
  const rows = await sql`SELECT id, email, name, role, active, created_at FROM users WHERE id = ${String(claims.sub)}`;
  const existing = rows[0];
  const now = new Date().toISOString();
  const email = String(claims.email || existing?.email || '');
  const name = String(claims.name || claims.preferred_username || existing?.name || email || 'Employee');
  let role = existing?.role || 'employee';
  if (isBootstrapSuperAdmin(claims)) role = 'super_admin';
  else if (isBootstrapAdmin(claims) && role !== 'super_admin') role = 'admin';
  const active = existing?.active ?? true;
  const createdAt = existing?.created_at || now;

  await sql`UPSERT INTO users (id, email, name, role, active, created_at)
    VALUES (${String(claims.sub)}, ${email}, ${name}, ${role}, ${active}, ${createdAt})`;

  if (!active) {
    const error = new Error('This employee account is disabled.');
    error.statusCode = 403;
    throw error;
  }

  return { id: String(claims.sub), email, name, role, active, createdAt };
}

export function requireAdmin(user) {
  if (!['admin', 'super_admin'].includes(user.role)) {
    const error = new Error('Administrator access is required.');
    error.statusCode = 403;
    throw error;
  }
}

export function requireSuperAdmin(user) {
  if (user.role !== 'super_admin') {
    const error = new Error('Super administrator access is required.');
    error.statusCode = 403;
    throw error;
  }
}
