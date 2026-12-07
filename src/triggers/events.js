'use strict';

const { apiUrl, toList } = require('../lib/api');
const { verifySignature, findSignatureHeader } = require('../lib/signature');
const samples = require('../lib/samples');

// Every event type of docs/api.md "Webhook events". Opt-in types are only sent when listed by name.
const EVENT_TYPES = {
  'notification.created': 'Notification created',
  'notification.sent': 'Notification sent',
  'notification.failed': 'Notification failed',
  'notification.cancelled': 'Notification cancelled',
  'notification.opened': 'Notification opened',
  'notification.clicked': 'Notification clicked',
  'delivery.failed': 'Delivery failed (opt-in, one per refused push)',
  'subscriber.created': 'Subscriber created',
  'subscriber.updated': 'Subscriber updated',
  'subscriber.deleted': 'Subscriber deleted',
  'subscriber.unsubscribed': 'Subscriber unsubscribed',
  'import.completed': 'Import completed',
  'email.sent': 'Email sent (opt-in)',
  'email.delivered': 'Email delivered (opt-in)',
  'email.bounced': 'Email bounced (opt-in)',
  'email.unsubscribed': 'Email unsubscribed (opt-in)',
  'sms.sent': 'SMS sent (opt-in)',
  'sms.delivered': 'SMS delivered (opt-in)',
  'sms.failed': 'SMS failed (opt-in)',
  'sms.received': 'SMS received (opt-in)',
  'journey.enrolled': 'Journey enrolled (opt-in)',
  'journey.completed': 'Journey completed (opt-in)',
  'journey.message_sent': 'Journey message sent (opt-in)',
  'export.completed': 'Export completed (opt-in)',
  'export.failed': 'Export failed (opt-in)',
  'in_app_message.clicked': 'In-app message clicked (opt-in)',
};

// Not included in `*`: only sent when listed by name (WebhookEventType::optIn on the server).
const OPT_IN = new Set([
  'delivery.failed',
  'email.sent',
  'email.delivered',
  'email.bounced',
  'email.unsubscribed',
  'sms.sent',
  'sms.delivered',
  'sms.failed',
  'sms.received',
  'journey.enrolled',
  'journey.completed',
  'journey.message_sent',
  'export.completed',
  'export.failed',
  'in_app_message.clicked',
]);

const subscribedTypes = (bundle, fixedEvents) =>
  fixedEvents || toList(bundle.inputData && bundle.inputData.event_types).filter((type) => EVENT_TYPES[type]);

const makeSubscribe = (fixedEvents) => async (z, bundle) => {
  const events = subscribedTypes(bundle, fixedEvents);
  if (events.length === 0) {
    throw new z.errors.Error('Choose at least one Pushee event type.', 'InvalidData', 400);
  }
  const response = await z.request({
    url: apiUrl('/webhooks'),
    method: 'POST',
    body: { url: bundle.targetUrl, events, description: 'Zapier' },
  });
  // Pushee answers with the endpoint and its signing secret (shown once); Zapier keeps this as bundle.subscribeData.
  return response.data;
};

const performUnsubscribe = async (z, bundle) => {
  const id = bundle.subscribeData && bundle.subscribeData.id;
  if (!id) return {};
  const response = await z.request({
    url: apiUrl(`/webhooks/${encodeURIComponent(id)}`),
    method: 'DELETE',
    skipThrowForStatus: true,
  });
  // 404: the endpoint was already deleted in the dashboard; nothing left to do.
  if (response.status !== 404) response.throwForStatus();
  return {};
};

const parseEvent = (bundle) => {
  const raw = bundle.rawRequest && bundle.rawRequest.content;
  if (typeof raw === 'string' && raw !== '') {
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  const cleaned = bundle.cleanedRequest;
  if (cleaned && typeof cleaned === 'object') {
    if (cleaned.type) return cleaned;
    if (cleaned.content && typeof cleaned.content === 'object') return cleaned.content;
  }
  return null;
};

const isAllowed = (type, allowed) => allowed.includes(type) || (allowed.includes('*') && !OPT_IN.has(type));

const makePerform = (fixedEvents) => async (z, bundle) => {
  const subscribeData = bundle.subscribeData || {};
  const secret = subscribeData.secret;

  if (secret) {
    const header = findSignatureHeader(bundle.rawRequest && bundle.rawRequest.headers);
    const result = verifySignature(header, bundle.rawRequest && bundle.rawRequest.content, secret);
    if (!result.ok) {
      throw new z.errors.HaltedError(`Ignored a request that is not a valid signed Pushee webhook (${result.reason}).`);
    }
  } else {
    z.console.log('No Pushee signing secret in subscribeData; the request was not verified. Turn the Zap off and on to resubscribe.');
  }

  const event = parseEvent(bundle);
  if (!event || typeof event !== 'object' || typeof event.type !== 'string' || !event.id) {
    throw new z.errors.HaltedError('Ignored a request that is not a Pushee event.');
  }

  const allowed = Array.isArray(subscribeData.events) && subscribeData.events.length > 0
    ? subscribeData.events
    : subscribedTypes(bundle, fixedEvents);
  if (!isAllowed(event.type, allowed)) {
    // e.g. webhook.test, or a type this Zap did not subscribe to.
    return [];
  }

  return [event];
};

const makePerformList = (fixedEvents) => async (z, bundle) => {
  const types = subscribedTypes(bundle, fixedEvents);
  const list = (types.length ? types : ['notification.sent']).map((type) => samples.events[type]).filter(Boolean);
  return list.length ? list : [samples.events['notification.sent']];
};

const hookTrigger = ({ key, noun, label, description, events, sampleType }) => ({
  key,
  noun,
  display: { label, description },
  operation: {
    type: 'hook',
    performSubscribe: makeSubscribe(events),
    performUnsubscribe,
    perform: makePerform(events),
    performList: makePerformList(events),
    sample: samples.events[sampleType || events[0]],
  },
});

const triggers = [
  hookTrigger({
    key: 'notification_sent',
    noun: 'Notification',
    label: 'Notification Sent',
    description: 'Triggers when a notification finished sending with at least one push accepted.',
    events: ['notification.sent'],
  }),
  hookTrigger({
    key: 'notification_failed',
    noun: 'Notification',
    label: 'Notification Failed',
    description: 'Triggers when a notification finished without any accepted push, or could not start.',
    events: ['notification.failed'],
  }),
  hookTrigger({
    key: 'notification_opened',
    noun: 'Open',
    label: 'Notification Opened',
    description: 'Triggers when a device opens a notification for the first time.',
    events: ['notification.opened'],
  }),
  hookTrigger({
    key: 'notification_clicked',
    noun: 'Click',
    label: 'Notification Action Clicked',
    description: 'Triggers when a device taps an action button of a notification for the first time.',
    events: ['notification.clicked'],
  }),
  hookTrigger({
    key: 'subscriber_created',
    noun: 'Subscriber',
    label: 'New Subscriber',
    description: 'Triggers when a new device registers through the Pushee SDK.',
    events: ['subscriber.created'],
  }),
  hookTrigger({
    key: 'subscriber_updated',
    noun: 'Subscriber',
    label: 'Subscriber Updated',
    description: "Triggers when a device's tags or external id change.",
    events: ['subscriber.updated'],
  }),
  hookTrigger({
    key: 'subscriber_unsubscribed',
    noun: 'Subscriber',
    label: 'Subscriber Unsubscribed',
    description: "Triggers when APNs or FCM reports a device's token as gone.",
    events: ['subscriber.unsubscribed'],
  }),
];

const newEvent = {
  key: 'new_event',
  noun: 'Event',
  display: {
    label: 'New Event',
    description: 'Triggers when any of the Pushee webhook events you choose happens.',
  },
  operation: {
    type: 'hook',
    inputFields: [
      {
        key: 'event_types',
        label: 'Event Types',
        required: true,
        list: true,
        choices: EVENT_TYPES,
        helpText: 'The Pushee events that start this Zap. Opt-in types (delivery.failed, email.*) can be noisy.',
      },
    ],
    performSubscribe: makeSubscribe(null),
    performUnsubscribe,
    perform: makePerform(null),
    performList: makePerformList(null),
    sample: samples.events['notification.sent'],
  },
};

module.exports = { triggers: [...triggers, newEvent], EVENT_TYPES, makePerform, parseEvent, isAllowed };
