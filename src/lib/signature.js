'use strict';

const crypto = require('node:crypto');

const DEFAULT_TOLERANCE_SECONDS = 300;

// Parses `t=<unix>,v1=<hex>[,v1=<hex>]` (a second v1 appears after a rotation with a grace period).
const parseHeader = (header) => {
  let timestamp = null;
  const signatures = [];
  for (const part of String(header || '').split(',')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value);
    else if (key === 'v1' && value !== '') signatures.push(value);
  }
  return { timestamp, signatures };
};

const sign = (secret, timestamp, rawBody) =>
  crypto.createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');

/**
 * Verifies a Pushee-Signature header against the raw request body.
 * Returns { ok: true } or { ok: false, reason }.
 */
const verifySignature = (header, rawBody, secret, options = {}) => {
  const tolerance = options.toleranceSeconds === undefined ? DEFAULT_TOLERANCE_SECONDS : options.toleranceSeconds;
  const now = options.now === undefined ? Math.floor(Date.now() / 1000) : options.now;

  if (!secret) return { ok: false, reason: 'no signing secret' };
  if (!header) return { ok: false, reason: 'missing Pushee-Signature header' };
  if (typeof rawBody !== 'string' && !Buffer.isBuffer(rawBody)) return { ok: false, reason: 'missing raw body' };

  const { timestamp, signatures } = parseHeader(header);
  if (timestamp === null || signatures.length === 0) return { ok: false, reason: 'malformed Pushee-Signature header' };
  if (Math.abs(now - timestamp) > tolerance) return { ok: false, reason: 'timestamp outside the tolerance' };

  const expected = Buffer.from(sign(secret, timestamp, rawBody), 'utf8');
  const matches = signatures.some((signature) => {
    const given = Buffer.from(signature, 'utf8');
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });

  return matches ? { ok: true } : { ok: false, reason: 'signature mismatch' };
};

// Zapier renames inbound headers (`Pushee-Signature` arrives as `Http-Pushee-Signature`); match either, any case.
const findSignatureHeader = (headers) => {
  if (!headers || typeof headers !== 'object') return undefined;
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    if (lower === 'pushee-signature' || lower === 'http-pushee-signature') return value;
  }
  return undefined;
};

module.exports = { verifySignature, parseHeader, sign, findSignatureHeader, DEFAULT_TOLERANCE_SECONDS };
