'use strict';

// Sample payloads taken from docs/api.md (Webhook events, Subscribers, Users).

const PROJECT_ID = '01jf0x8y7z6a5b4c3d2e1f0g9h';

const notification = (overrides = {}) => ({
  id: '01jg2v4w4a1b2c3d4e5f6g7h8j',
  status: 'sent',
  schedule: { mode: 'now', at: null, time: null, date: null },
  recipient_count: 1200,
  sent_count: 1187,
  failed_count: 13,
  received_count: 0,
  opened_count: 0,
  clicked_count: 0,
  error_code: null,
  created_at: '2026-12-06T10:00:00+00:00',
  started_at: '2026-12-06T10:00:01+00:00',
  finished_at: '2026-12-06T10:00:42+00:00',
  cancelled_at: null,
  targeting: { type: 'all' },
  title: 'Hello',
  body: 'World',
  ...overrides,
});

const subscriber = (overrides = {}) => ({
  id: '01jf1a2b3c4d5e6f7g8h9j0k1m',
  platform: 'ios',
  app_identifier: 'com.acme.app',
  external_id: 'user-42',
  identity_verified: false,
  language: 'de-DE',
  country: 'DE',
  timezone: 'Europe/Berlin',
  status: 'active',
  notifications_enabled: true,
  sdk_version: '1.2.3',
  app_version: '2.3.1',
  os_version: '17.4.1',
  device_model: 'iPhone15,2',
  last_seen_at: '2026-12-06T10:04:58+00:00',
  created_at: '2026-11-02T08:00:00+00:00',
  tags: { plan: 'pro' },
  ...overrides,
});

const envelope = (id, type, createdAt, data) => ({ id, type, created_at: createdAt, project_id: PROJECT_ID, data });

const events = {
  'notification.created': envelope('01jg2v4w5k8m9n0p1q2r3s4t5v', 'notification.created', '2026-12-06T10:00:00.120Z', {
    notification: notification({
      status: 'queued',
      recipient_count: null,
      sent_count: 0,
      failed_count: 0,
      started_at: null,
      finished_at: null,
    }),
  }),
  'notification.sent': envelope('01jg2v6a7b8c9d0e1f2g3h4j5k', 'notification.sent', '2026-12-06T10:00:42.512Z', {
    notification: notification(),
  }),
  'notification.failed': envelope('01jg2v6a7b8c9d0e1f2g3h4j5m', 'notification.failed', '2026-12-06T10:00:42.512Z', {
    notification: notification({ status: 'failed', recipient_count: 0, sent_count: 0, failed_count: 0, error_code: 'no_recipients' }),
  }),
  'notification.cancelled': envelope('01jg2v6a7b8c9d0e1f2g3h4j5n', 'notification.cancelled', '2026-12-06T10:00:42.512Z', {
    notification: notification({
      status: 'cancelled',
      recipient_count: null,
      sent_count: 0,
      failed_count: 0,
      started_at: null,
      finished_at: null,
      cancelled_at: '2026-12-06T10:00:42+00:00',
    }),
  }),
  'notification.opened': envelope('01jg2v8b9c0d1e2f3g4h5j6k7m', 'notification.opened', '2026-12-06T10:02:51.004Z', {
    notification_id: '01jg2v4w4a1b2c3d4e5f6g7h8j',
    subscriber_id: '01jf1a2b3c4d5e6f7g8h9j0k1m',
    external_id: 'user-42',
    platform: 'ios',
  }),
  'notification.clicked': envelope('01jg2v9c0d1e2f3g4h5j6k7m8n', 'notification.clicked', '2026-12-06T10:03:12.004Z', {
    notification_id: '01jg2v4w4a1b2c3d4e5f6g7h8j',
    subscriber_id: '01jf1a2b3c4d5e6f7g8h9j0k1m',
    external_id: 'user-42',
    platform: 'ios',
    action: 'reply',
  }),
  'delivery.failed': envelope('01jg2v7d8e9f0g1h2j3k4m5n6p', 'delivery.failed', '2026-12-06T10:00:03.871Z', {
    notification_id: '01jg2v4w4a1b2c3d4e5f6g7h8j',
    subscriber_id: '01jf1a2b3c4d5e6f7g8h9j0k1m',
    external_id: null,
    platform: 'android',
    error_code: 'unregistered',
  }),
  'subscriber.created': envelope('01jg2vaa0b1c2d3e4f5g6h7j8k', 'subscriber.created', '2026-12-06T10:04:58.310Z', {
    subscriber: subscriber(),
  }),
  'subscriber.updated': envelope('01jg2vab1c2d3e4f5g6h7j8k9m', 'subscriber.updated', '2026-12-06T10:05:00.310Z', {
    subscriber: subscriber(),
    changed: ['tags'],
  }),
  'subscriber.deleted': envelope('01jg2vbb1c2d3e4f5g6h7j8k9m', 'subscriber.deleted', '2026-12-06T10:06:00.000Z', {
    subscriber_id: '01jf1a2b3c4d5e6f7g8h9j0k1m',
    external_id: null,
    platform: 'android',
  }),
  'subscriber.unsubscribed': envelope('01jg2vbc2d3e4f5g6h7j8k9m0n', 'subscriber.unsubscribed', '2026-12-06T10:00:03.870Z', {
    subscriber_id: '01jf1a2b3c4d5e6f7g8h9j0k1m',
    external_id: null,
    platform: 'android',
    reason: 'unregistered',
  }),
  'import.completed': envelope('01jg2vcd3e4f5g6h7j8k9m0n1p', 'import.completed', '2026-12-06T10:12:44.902Z', {
    import: {
      id: '01jg2vbz1a2b3c4d5e6f7g8h9j',
      status: 'completed',
      platform: 'ios',
      app_identifier: 'com.acme.app',
      file_name: 'onesignal.csv',
      total_rows: 5733,
      processed_rows: 5733,
      imported: 5610,
      existing: 0,
      reported: 123,
      opted_out: 98,
      limit_reached: false,
      failure: null,
      failure_message: null,
      created_at: '2026-12-06T10:10:00+00:00',
      started_at: '2026-12-06T10:10:01+00:00',
      finished_at: '2026-12-06T10:12:44+00:00',
    },
  }),
  'email.sent': envelope('01jg2vde4f5g6h7j8k9m0n1p2q', 'email.sent', '2026-12-06T10:20:00.000Z', {
    email_id: '01jg2vdd3e4f5g6h7j8k9m0n1p',
    delivery_id: '01jg2vdf5g6h7j8k9m0n1p2q3r',
    contact_id: null,
    email: 'jane@example.com',
  }),
  'email.delivered': envelope('01jg2vdg5g6h7j8k9m0n1p2q3r', 'email.delivered', '2026-12-06T10:20:05.000Z', {
    email_id: '01jg2vdd3e4f5g6h7j8k9m0n1p',
    delivery_id: '01jg2vdf5g6h7j8k9m0n1p2q3r',
    contact_id: null,
    email: 'jane@example.com',
  }),
  'email.bounced': envelope('01jg2vdh6h7j8k9m0n1p2q3r4s', 'email.bounced', '2026-12-06T10:20:09.000Z', {
    delivery_id: '01jg2vdf5g6h7j8k9m0n1p2q3r',
    contact_id: null,
    email: 'jane@example.com',
    reason: 'hard_bounce',
  }),
  'email.unsubscribed': envelope('01jg2vdj7j8k9m0n1p2q3r4s5t', 'email.unsubscribed', '2026-12-06T10:25:00.000Z', {
    contact_id: '01jg2vdk8k9m0n1p2q3r4s5t6v',
    email: 'jane@example.com',
    source: 'link',
    delivery_id: '01jg2vdf5g6h7j8k9m0n1p2q3r',
  }),
};

const user = {
  external_id: 'user-42',
  identity_verified: false,
  aliases: {},
  subscriber_count: 1,
  subscribers: [
    subscriber({
      id: '01jf1a2b3c4d5e6f7g8h9j0k2n',
      platform: 'android',
      app_version: null,
      os_version: null,
      device_model: null,
      tags: { beta: 'true', plan: 'pro' },
    }),
  ],
};

module.exports = { PROJECT_ID, notification, subscriber, events, user };
