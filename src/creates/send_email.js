'use strict';

const { apiUrl, toList, isPlainObject } = require('../lib/api');

const TARGETS = {
  to: 'Email addresses',
  external_ids: 'External ids (your user ids)',
  contact_ids: 'Contact ids',
  segment_id: 'Saved segment',
  all_contacts: 'All contacts',
};

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const body = { subject: input.subject, html: input.html };
  if (input.kind) body.kind = input.kind;
  if (input.preheader) body.preheader = input.preheader;
  if (input.send_at) body.send_at = input.send_at;
  if (isPlainObject(input.data)) {
    const data = {};
    for (const [key, value] of Object.entries(input.data)) {
      if (key.trim() !== '' && value !== undefined && value !== null) data[key.trim()] = value;
    }
    if (Object.keys(data).length) body.data = data;
  }

  const target = input.target || 'to';
  if (target === 'all_contacts') {
    body.all_contacts = true;
  } else if (target === 'segment_id') {
    if (!input.segment_id) throw new z.errors.Error('Enter the segment id.', 'InvalidData', 400);
    body.segment_id = String(input.segment_id).trim();
  } else if (TARGETS[target]) {
    const ids = toList(input[target]);
    if (ids.length === 0) throw new z.errors.Error(`Enter at least one value for "${TARGETS[target]}".`, 'InvalidData', 400);
    body[target] = ids;
  } else {
    throw new z.errors.Error(`Unknown audience "${target}".`, 'InvalidData', 400);
  }

  const headers = {};
  if (input.idempotency_key) headers['Idempotency-Key'] = String(input.idempotency_key).trim();

  // A JSON string, not an object: zapier-platform-core strips {{curlies}} from top-level string fields of an
  // object body, which would delete Pushee merge tags such as {{ name | "there" }}.
  const response = await z.request({ url: apiUrl('/emails'), method: 'POST', headers, body: JSON.stringify(body) });
  return response.data && response.data.data ? response.data.data : response.data;
};

module.exports = {
  key: 'send_email',
  noun: 'Email',
  display: {
    label: 'Send Email',
    description: 'Sends an email to addresses, to contacts, to users or to a saved segment.',
  },
  operation: {
    inputFields: [
      { key: 'subject', label: 'Subject', required: true, helpText: 'Merge tags are allowed, for example {{ name | "there" }}.' },
      { key: 'html', label: 'HTML Body', type: 'text', required: true, helpText: 'The plain-text part is derived from it.' },
      { key: 'target', label: 'Audience', required: true, choices: TARGETS, default: 'to', helpText: 'Who receives it. Fill in the matching field below.' },
      { key: 'to', label: 'Email Addresses', list: true, required: false, helpText: 'For the "Email addresses" audience: up to 50 addresses (transactional only).' },
      { key: 'external_ids', label: 'External Ids', list: true, required: false, helpText: 'For the "External ids" audience: contacts by external id.' },
      { key: 'contact_ids', label: 'Contact Ids', list: true, required: false, helpText: 'For the "Contact ids" audience.' },
      { key: 'segment_id', label: 'Segment Id', required: false, helpText: 'For the "Saved segment" audience: the segment id from the Pushee dashboard.' },
      {
        key: 'kind',
        label: 'Kind',
        required: false,
        choices: { transactional: 'Transactional', campaign: 'Campaign' },
        default: 'transactional',
        helpText: 'Campaigns go only to subscribed contacts.',
      },
      { key: 'preheader', label: 'Preheader', required: false, helpText: 'Optional preview text.' },
      { key: 'data', label: 'Merge Values', dict: true, required: false, helpText: 'Values for merge tags such as {{ order }}.' },
      { key: 'send_at', label: 'Send At', type: 'datetime', required: false, helpText: 'Optional. Schedules the send (at most 90 days ahead).' },
      {
        key: 'idempotency_key',
        label: 'Idempotency Key',
        required: false,
        helpText: 'Optional. A retry with the same key and content does not send twice (for example map an order id here).',
      },
    ],
    perform,
    sample: {
      id: '01jg2v4w4a1b2c3d4e5f6g7h8m',
      kind: 'transactional',
      status: 'queued',
      name: null,
      subject: 'Your receipt',
      from_email: 'news@acme.test',
      from_name: 'Acme',
      reply_to: null,
      audience: 'addresses',
      counts: { recipients: 0, sent: 0, delivered: 0, bounced: 0, complained: 0, failed: 0, suppressed: 0, opened: 0, clicked: 0, unsubscribed: 0 },
      error_code: null,
      scheduled_at: null,
      created_at: '2026-12-06T10:00:00+00:00',
      started_at: null,
      finished_at: null,
      cancelled_at: null,
    },
  },
};
