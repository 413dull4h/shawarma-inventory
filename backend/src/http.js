const allowedOrigin = process.env.ALLOWED_ORIGIN || '*';

export function response(statusCode, body = null) {
  return {
    statusCode,
    isBase64Encoded: false,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      Vary: 'Origin',
    },
    body: JSON.stringify(body ?? {}),
  };
}

export function ok(data, statusCode = 200) {
  return response(statusCode, { data });
}

export function fail(statusCode, error) {
  return response(statusCode, { error });
}

export function getMethod(event) {
  return event.requestContext?.http?.method || event.httpMethod || 'GET';
}

export function getPath(event) {
  return event.rawPath || event.path || '/';
}

export function parseBody(event) {
  if (!event.body) return {};
  if (typeof event.body === 'object') return event.body;
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error('Request body must be valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

export function assertString(value, field, max = 200) {
  if (typeof value !== 'string' || !value.trim()) {
    const error = new Error(`${field} is required.`);
    error.statusCode = 400;
    throw error;
  }
  if (value.trim().length > max) {
    const error = new Error(`${field} is too long.`);
    error.statusCode = 400;
    throw error;
  }
  return value.trim();
}
