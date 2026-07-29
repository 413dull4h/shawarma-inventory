const IDP_BASE = 'https://organization-manager.api.cloud.yandex.net/organization-manager/v1/idp';
const OPERATION_BASE = 'https://operation.api.cloud.yandex.net/operations';

function makeError(message, statusCode = 502) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readJson(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body?.message || body?.error?.message || `Yandex Identity Hub returned ${response.status}.`;
    throw makeError(message, response.status >= 400 && response.status < 500 ? 400 : 502);
  }
  return body;
}

async function waitForOperation(operation, token) {
  let current = operation;
  for (let attempt = 0; attempt < 24 && !current.done; attempt += 1) {
    await sleep(250);
    const response = await fetch(`${OPERATION_BASE}/${encodeURIComponent(current.id)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    current = await readJson(response);
  }

  if (!current.done) throw makeError('Yandex Identity Hub is still creating the account. Try again shortly.', 504);
  if (current.error) throw makeError(current.error.message || 'Yandex Identity Hub could not create the account.', 400);
  return current.response || {};
}

export async function createIdentityHubUser(input, context) {
  const userpoolId = process.env.USERPOOL_ID;
  if (!userpoolId) throw makeError('USERPOOL_ID is not configured for the Cloud Function.', 503);

  const token = context?.token?.access_token || context?.token?.accessToken || '';
  if (!token) throw makeError('The Cloud Function has no service-account IAM token.', 503);

  const response = await fetch(`${IDP_BASE}/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      userpoolId,
      username: input.email,
      fullName: input.name,
      email: input.email,
      passwordSpec: { password: input.password },
      isActive: true,
    }),
  });

  const operation = await readJson(response);
  const created = operation.done ? (operation.response || {}) : await waitForOperation(operation, token);
  const id = created.id || operation.metadata?.userId || operation.metadata?.id;
  if (!id) throw makeError('The account was created, but its Yandex user ID was not returned. Refresh the team list after the first login.', 502);

  return {
    id: String(id),
    name: String(created.fullName || input.name),
    email: String(created.email || input.email),
    username: String(created.username || input.email),
  };
}
