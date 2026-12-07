'use strict';

const addHeaders = (request, z, bundle) => {
  request.headers = request.headers || {};
  if (bundle.authData && bundle.authData.api_key) {
    request.headers.Authorization = `Bearer ${String(bundle.authData.api_key).trim()}`;
  }
  request.headers.Accept = 'application/json';
  const method = String(request.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'DELETE' && !request.headers['Content-Type']) {
    request.headers['Content-Type'] = 'application/json';
  }
  return request;
};

const parseBody = (response) => {
  if (response.data && typeof response.data === 'object') return response.data;
  try {
    return JSON.parse(response.content);
  } catch (e) {
    return {};
  }
};

const header = (response, name) => {
  if (typeof response.getHeader === 'function') return response.getHeader(name);
  if (response.headers && typeof response.headers.get === 'function') return response.headers.get(name);
  return undefined;
};

// Turns Pushee's error answers into messages a Zap user can act on.
const handleErrors = (response, z) => {
  const status = response.status;
  if (status < 400) return response;

  const body = parseBody(response);
  const message = typeof body.message === 'string' ? body.message : '';

  if (status === 401) {
    throw new z.errors.Error(
      'Pushee rejected the REST key (401). Check that it is an active "sk_" REST key of this project ' +
        '(not the public app key), that it has not expired or been revoked, and that the Pushee URL is right.',
      'AuthenticationError',
      status,
    );
  }

  if (status === 403) {
    const scope = body.required_scope;
    throw new z.errors.Error(
      scope
        ? `This Pushee REST key lacks the "${scope}" scope. Create a key with "${scope}" (or without a scope list) in the Pushee dashboard and reconnect.`
        : `Pushee refused the request (403)${message ? `: ${message}` : '.'}`,
      'PermissionError',
      status,
    );
  }

  if (status === 402) {
    throw new z.errors.Error(
      `Pushee refused the request because a quota is used up${message ? `: ${message}` : '.'}`,
      body.code || 'QuotaExceeded',
      status,
    );
  }

  if (status === 422) {
    const details = [];
    if (body.errors && typeof body.errors === 'object') {
      for (const [field, messages] of Object.entries(body.errors)) {
        details.push(`${field}: ${[].concat(messages).join(' ')}`);
      }
    }
    throw new z.errors.Error(
      `Pushee could not accept the data (422)${details.length ? `. ${details.join('; ')}` : message ? `: ${message}` : '.'}`,
      'InvalidData',
      status,
    );
  }

  if (status === 429) {
    const retryAfter = parseInt(header(response, 'retry-after'), 10);
    throw new z.errors.ThrottledError(
      'Pushee rate limit reached (429). Zapier will retry later.',
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60,
    );
  }

  return response;
};

module.exports = { befores: [addHeaders], afters: [handleErrors], addHeaders, handleErrors };
