'use strict';

const { App, appTester, authData, api, setup } = require('./helpers');
const { sign } = require('../src/lib/signature');
const samples = require('../src/lib/samples');

const SECRET = 'whsec_zapier_test_secret';
const TARGET = 'https://hooks.zapier.com/hooks/standard/1/abc/';

const trigger = (key) => App.triggers[key].operation;

const signedRequest = (event, { secret = SECRET, t = Math.floor(Date.now() / 1000), extra = '' } = {}) => {
  const content = JSON.stringify(event);
  return {
    rawRequest: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Http-Pushee-Signature': `t=${t},v1=${sign(secret, t, content)}${extra}` },
      content,
    },
    cleanedRequest: JSON.parse(content),
  };
};

describe('REST hook triggers', () => {
  setup();

  it('defines one trigger per common event plus New Event', () => {
    expect(Object.keys(App.triggers).sort()).toEqual(
      [
        'new_event',
        'notification_clicked',
        'notification_failed',
        'notification_opened',
        'notification_sent',
        'subscriber_created',
        'subscriber_unsubscribed',
        'subscriber_updated',
      ].sort(),
    );
  });

  it('subscribes with the target URL and keeps the id and secret', async () => {
    const endpoint = { id: 'wh1', url: TARGET, events: ['notification.sent'], secret: SECRET };
    api()
      .post('/api/v1/webhooks', { url: TARGET, events: ['notification.sent'], description: 'Zapier' })
      .reply(201, endpoint);
    const result = await appTester(trigger('notification_sent').performSubscribe, { authData, targetUrl: TARGET });
    expect(result).toEqual(endpoint);
  });

  it('subscribes New Event with the chosen types', async () => {
    api()
      .post('/api/v1/webhooks', { url: TARGET, events: ['subscriber.created', 'delivery.failed'], description: 'Zapier' })
      .reply(201, { id: 'wh2', events: ['subscriber.created', 'delivery.failed'], secret: SECRET });
    const result = await appTester(trigger('new_event').performSubscribe, {
      authData,
      targetUrl: TARGET,
      inputData: { event_types: ['subscriber.created', 'delivery.failed', 'not.a.type'] },
    });
    expect(result.id).toBe('wh2');
  });

  it('unsubscribes by id', async () => {
    api().delete('/api/v1/webhooks/wh1').reply(204);
    await appTester(trigger('notification_sent').performUnsubscribe, {
      authData,
      targetUrl: TARGET,
      subscribeData: { id: 'wh1', secret: SECRET },
    });
  });

  it('treats an already deleted endpoint as unsubscribed', async () => {
    api().delete('/api/v1/webhooks/wh1').reply(404, { message: 'Not found.' });
    await appTester(trigger('notification_sent').performUnsubscribe, { authData, subscribeData: { id: 'wh1' } });
  });

  it('returns a validly signed event', async () => {
    const event = samples.events['notification.sent'];
    const result = await appTester(trigger('notification_sent').perform, {
      authData,
      subscribeData: { id: 'wh1', events: ['notification.sent'], secret: SECRET },
      ...signedRequest(event),
    });
    expect(result).toEqual([event]);
  });

  it('halts on a tampered body', async () => {
    const request = signedRequest(samples.events['notification.sent']);
    request.rawRequest.content = request.rawRequest.content.replace('"sent_count":1187', '"sent_count":9999');
    await expect(
      appTester(trigger('notification_sent').perform, {
        authData,
        subscribeData: { id: 'wh1', events: ['notification.sent'], secret: SECRET },
        ...request,
      }),
    ).rejects.toThrow(/signature mismatch/);
  });

  it('halts on a missing signature', async () => {
    const request = signedRequest(samples.events['notification.sent']);
    delete request.rawRequest.headers['Http-Pushee-Signature'];
    await expect(
      appTester(trigger('notification_sent').perform, {
        authData,
        subscribeData: { id: 'wh1', secret: SECRET },
        ...request,
      }),
    ).rejects.toThrow(/missing Pushee-Signature/);
  });

  it('ignores event types the Zap did not subscribe to', async () => {
    const result = await appTester(trigger('notification_sent').perform, {
      authData,
      subscribeData: { id: 'wh1', events: ['notification.sent'], secret: SECRET },
      ...signedRequest(samples.events['subscriber.created']),
    });
    expect(result).toEqual([]);
  });

  it('performList returns documented samples', async () => {
    const list = await appTester(trigger('new_event').performList, {
      authData,
      inputData: { event_types: ['notification.opened', 'subscriber.created'] },
    });
    expect(list.map((event) => event.type)).toEqual(['notification.opened', 'subscriber.created']);
    expect(list.every((event) => event.id && event.project_id)).toBe(true);
  });
});

describe('event types', () => {
  const fs = require('fs');
  const path = require('path');
  const { EVENT_TYPES, isAllowed } = require('../src/triggers/events');
  const server = path.join(__dirname, '..', '..', '..', 'app', 'Webhooks', 'WebhookEventType.php');

  // Inside the monorepo only: the published integration has no server source next to it.
  (fs.existsSync(server) ? it : it.skip)('lists every event type the server sends', () => {
    const source = fs.readFileSync(server, 'utf8');
    const types = [...source.matchAll(/case \w+ = '([^']+)';/g)].map((m) => m[1]).filter((t) => t !== '*');
    expect(Object.keys(EVENT_TYPES).sort()).toEqual(types.sort());
  });

  it('keeps opt-in types out of *', () => {
    expect(isAllowed('notification.sent', ['*'])).toBe(true);
    for (const type of ['delivery.failed', 'email.sent', 'sms.received', 'journey.enrolled', 'export.failed', 'in_app_message.clicked']) {
      expect(isAllowed(type, ['*'])).toBe(false);
      expect(isAllowed(type, [type])).toBe(true);
    }
  });
});
