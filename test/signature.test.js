'use strict';

const { verifySignature, sign, findSignatureHeader } = require('../src/lib/signature');

// Test vector from docs/webhooks.md.
const VECTOR_SECRET = 'whsec_KEEP_THIS_ON_YOUR_SERVER_0123456789abcdef';
const VECTOR_T = 1767225600;
const VECTOR_BODY =
  '{"id":"01jg0000000000000000000000","type":"webhook.test","created_at":"2026-01-01T00:00:00.000Z","project_id":"01jf0000000000000000000000","data":{"webhook_id":"01jh0000000000000000000000","message":"This is a test event from Pushee."}}';
const VECTOR_HEADER = 't=1767225600,v1=d00ff153b34e21cbbf326fbeeced36a0c80ef97403314a7c3294daef5eebf7e1';

describe('verifySignature', () => {
  it('accepts the documented test vector', () => {
    expect(verifySignature(VECTOR_HEADER, VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T })).toEqual({ ok: true });
  });

  it('rejects a tampered body', () => {
    const result = verifySignature(VECTOR_HEADER, VECTOR_BODY.replace('test event', 'Test event'), VECTOR_SECRET, {
      now: VECTOR_T,
    });
    expect(result).toEqual({ ok: false, reason: 'signature mismatch' });
  });

  it('rejects a wrong secret', () => {
    expect(verifySignature(VECTOR_HEADER, VECTOR_BODY, 'whsec_other', { now: VECTOR_T }).ok).toBe(false);
  });

  it('rejects a stale timestamp (more than 5 minutes away)', () => {
    expect(verifySignature(VECTOR_HEADER, VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T + 301 })).toEqual({
      ok: false,
      reason: 'timestamp outside the tolerance',
    });
    expect(verifySignature(VECTOR_HEADER, VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T - 301 }).ok).toBe(false);
    expect(verifySignature(VECTOR_HEADER, VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T + 300 }).ok).toBe(true);
  });

  it('accepts any v1 after a rotation (old and new secret)', () => {
    const header = `t=${VECTOR_T},v1=${sign('whsec_new', VECTOR_T, VECTOR_BODY)},v1=${sign(VECTOR_SECRET, VECTOR_T, VECTOR_BODY)}`;
    expect(verifySignature(header, VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T }).ok).toBe(true);
    expect(verifySignature(header, VECTOR_BODY, 'whsec_new', { now: VECTOR_T }).ok).toBe(true);
    expect(verifySignature(header, VECTOR_BODY, 'whsec_unrelated', { now: VECTOR_T }).ok).toBe(false);
  });

  it('rejects malformed headers', () => {
    expect(verifySignature('v1=abc', VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T }).reason).toBe(
      'malformed Pushee-Signature header',
    );
    expect(verifySignature(`t=${VECTOR_T}`, VECTOR_BODY, VECTOR_SECRET, { now: VECTOR_T }).ok).toBe(false);
    expect(verifySignature(undefined, VECTOR_BODY, VECTOR_SECRET).ok).toBe(false);
  });

  it('finds the header under the name Zapier gives it', () => {
    expect(findSignatureHeader({ 'Http-Pushee-Signature': 'x' })).toBe('x');
    expect(findSignatureHeader({ 'pushee-signature': 'y' })).toBe('y');
    expect(findSignatureHeader({ 'Content-Type': 'application/json' })).toBeUndefined();
  });
});
