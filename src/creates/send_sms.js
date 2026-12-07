'use strict';

const { apiUrl, toList } = require('../lib/api');

const TARGETS = {
  all: 'All subscribed numbers',
  phone_numbers: 'Phone numbers',
  external_ids: 'External ids (your user ids)',
  subscriber_ids: 'SMS subscriber ids',
  segment_id: 'Saved segment',
};

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const target = input.target || 'all';
  const to = {};
  if (target === 'all') {
    to.all = true;
  } else if (target === 'segment_id') {
    if (!input.segment_id) throw new z.errors.Error('Enter the segment id.', 'InvalidData', 400);
    to.segment_id = String(input.segment_id).trim();
  } else if (TARGETS[target]) {
    const ids = toList(input[target]);
    if (ids.length === 0) throw new z.errors.Error(`Enter at least one value for "${TARGETS[target]}".`, 'InvalidData', 400);
    to[target] = ids;
  } else {
    throw new z.errors.Error(`Unknown audience "${target}".`, 'InvalidData', 400);
  }

  const body = { body: input.body, to };
  if (input.send_at) body.send_at = input.send_at;

  // The API has no idempotency for SMS sends, so this step never sends an Idempotency-Key.
  const response = await z.request({ url: apiUrl('/sms'), method: 'POST', body: JSON.stringify(body) }); // string: see send_email.js
  return response.data && response.data.data ? response.data.data : response.data;
};

module.exports = {
  key: 'send_sms',
  noun: 'SMS',
  display: {
    label: 'Send SMS',
    description: 'Sends an SMS text to every subscribed number, to phone numbers, to users or to a saved segment.',
  },
  operation: {
    inputFields: [
      {
        key: 'body',
        label: 'Message',
        type: 'text',
        required: true,
        helpText: 'At most 1600 characters (10 SMS parts). The same text goes to every recipient.',
      },
      { key: 'target', label: 'Audience', required: true, choices: TARGETS, default: 'all', helpText: 'Who receives it. Fill in the matching field below.' },
      { key: 'phone_numbers', label: 'Phone Numbers', list: true, required: false, helpText: 'For the "Phone numbers" audience: up to 1000 numbers in international format (+4915112345678).' },
      { key: 'external_ids', label: 'External Ids', list: true, required: false, helpText: 'For the "External ids" audience: up to 1000 user ids.' },
      { key: 'subscriber_ids', label: 'SMS Subscriber Ids', list: true, required: false, helpText: 'For the "SMS subscriber ids" audience: up to 1000 ids.' },
      { key: 'segment_id', label: 'Segment Id', required: false, helpText: 'For the "Saved segment" audience: the segment id from the Pushee dashboard.' },
      { key: 'send_at', label: 'Send At', type: 'datetime', required: false, helpText: 'Optional. Schedules the send (at most 30 days ahead).' },
    ],
    perform,
    sample: {
      id: '01jg2v4w4a1b2c3d4e5f6g7h8k',
      kind: 'transactional',
      route: 'gateway',
      status: 'queued',
      body: 'Your code is 123456',
      encoding: 'gsm7',
      parts: 1,
      audience: { type: 'phone_numbers', count: 1 },
      send_at: null,
      respect_quiet_hours: false,
      recipients: 0,
      skipped: 0,
      counts: { queued: 0, claimed: 0, sent: 0, delivered: 0, failed: 0, cancelled: 0 },
      error_code: null,
      created_at: '2026-12-06T10:00:00+00:00',
      started_at: null,
      finished_at: null,
    },
  },
};
