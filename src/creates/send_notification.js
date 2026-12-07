'use strict';

const { apiUrl, toList, isPlainObject } = require('../lib/api');

const TARGETS = {
  all: 'All subscribers',
  external_ids: 'External ids (your user ids)',
  subscriber_ids: 'Subscriber ids (devices)',
  segment_id: 'Saved segment',
};

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const body = { title: input.title };
  if (input.body) body.body = input.body;
  if (input.image_url) body.image_url = input.image_url;

  if (isPlainObject(input.data)) {
    // Pushee rejects empty values in data, so only send keys that have one.
    const data = {};
    for (const [key, value] of Object.entries(input.data)) {
      if (key.trim() !== '' && value !== undefined && value !== null && String(value).trim() !== '') data[key.trim()] = value;
    }
    if (Object.keys(data).length) body.data = data;
  }

  const target = input.target || 'all';
  if (target === 'all') {
    body.all = true;
  } else if (target === 'external_ids' || target === 'subscriber_ids') {
    const ids = toList(input[target]);
    if (ids.length === 0) {
      throw new z.errors.Error(`Enter at least one value for "${TARGETS[target]}".`, 'InvalidData', 400);
    }
    body[target] = ids;
  } else if (target === 'segment_id') {
    if (!input.segment_id) throw new z.errors.Error('Enter the segment id.', 'InvalidData', 400);
    body.segment_id = String(input.segment_id).trim();
  } else {
    throw new z.errors.Error(`Unknown audience "${target}".`, 'InvalidData', 400);
  }

  const headers = {};
  if (input.idempotency_key) headers['Idempotency-Key'] = String(input.idempotency_key).trim();

  // A JSON string, not an object: zapier-platform-core strips {{curlies}} from top-level string fields of an
  // object body, which would delete Pushee merge tags such as {{ name | "there" }}.
  const response = await z.request({
    url: apiUrl('/notifications'),
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return response.data;
};

module.exports = {
  key: 'send_notification',
  noun: 'Notification',
  display: {
    label: 'Send Notification',
    description: 'Sends a push notification to everyone, to users, to devices or to a saved segment.',
  },
  operation: {
    inputFields: [
      { key: 'title', label: 'Title', required: true, helpText: '1 to 200 characters. Merge tags are allowed.' },
      { key: 'body', label: 'Message', type: 'text', required: false, helpText: 'At most 1000 characters.' },
      {
        key: 'target',
        label: 'Audience',
        required: true,
        choices: TARGETS,
        default: 'all',
        helpText: 'Who receives it. Fill in the matching field below.',
      },
      {
        key: 'external_ids',
        label: 'External Ids',
        list: true,
        required: false,
        helpText:
          'For the "External ids" audience: up to 1000 user ids. Every device of each user gets the push. External ids are client-asserted unless your project requires identity verification: do not send sensitive content this way.',
      },
      {
        key: 'subscriber_ids',
        label: 'Subscriber Ids',
        list: true,
        required: false,
        helpText: 'For the "Subscriber ids" audience: up to 1000 device ids.',
      },
      {
        key: 'segment_id',
        label: 'Segment Id',
        required: false,
        helpText: 'For the "Saved segment" audience: the segment id from the Pushee dashboard.',
      },
      {
        key: 'data',
        label: 'Data',
        dict: true,
        required: false,
        helpText:
          'Custom key/value data delivered to the app (at most 20 keys). Keys starting with aps, pushee, google, gcm or from are reserved.',
      },
      { key: 'image_url', label: 'Image URL', required: false, helpText: 'An https image URL.' },
      {
        key: 'idempotency_key',
        label: 'Idempotency Key',
        required: false,
        helpText:
          'Optional. A retry with the same key and content does not send twice (for example map an order id here).',
      },
    ],
    perform,
    sample: {
      id: '01jg2v4w4a1b2c3d4e5f6g7h8j',
      status: 'queued',
      schedule: { mode: 'now', at: null, time: null, date: null },
      recipient_count: null,
      sent_count: 0,
      failed_count: 0,
      received_count: 0,
      opened_count: 0,
      clicked_count: 0,
      error_code: null,
      created_at: '2026-12-06T10:00:00+00:00',
      started_at: null,
      finished_at: null,
      cancelled_at: null,
      targeting: { type: 'all' },
      title: 'Hello',
      body: 'World',
    },
  },
};
