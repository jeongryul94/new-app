const API_BASE = '/api';

async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const body = await response.json();
  if (!response.ok && body.success === false) {
    const err = new Error(body.error?.message || 'Request failed');
    err.code = body.error?.code;
    err.status = response.status;
    throw err;
  }

  return body;
}

export { apiRequest, API_BASE };
