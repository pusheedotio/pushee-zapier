'use strict';

const { App, appTester, authData, api, setup } = require('./helpers');
const samples = require('../src/lib/samples');

const send = App.creates.send_notification.operation.perform;
const tag = App.creates.tag_subscriber.operation.perform;
const track = App.creates.track_event.operation.perform;
const findSubscriber = App.searches.find_subscriber.operation.perform;
const findUser = App.searches.find_user.operation.perform;

describe('Send Notification', () => {
  setup();

  it('sends to everyone with data and an idempotency key', async () => {
    api()
      .matchHeader('idempotency-key', 'order-1042')
      .matchHeader('content-type', /application\/json/)
      .post('/api/v1/notifications', {
        title: 'Hello',
        body: 'World',
        data: { url: 'acme://orders/1' },
        all: true,
      })
      .reply(202, { id: 'n1', status: 'queued' });

    const result = await appTester(send, {
      authData,
      inputData: {
        title: 'Hello',
        body: 'World',
        target: 'all',
        data: { url: 'acme://orders/1', empty: '  ' },
        idempotency_key: 'order-1042',
      },
    });
    expect(result).toEqual({ id: 'n1', status: 'queued' });
  });

  it('targets external ids', async () => {
    api()
      .post('/api/v1/notifications', { title: 'Hi', external_ids: ['user-42', 'user-7'] })
      .reply(202, { id: 'n2' });
    const result = await appTester(send, {
      authData,
      inputData: { title: 'Hi', target: 'external_ids', external_ids: ['user-42', 'user-7', 'user-42'] },
    });
    expect(result.id).toBe('n2');
  });

  it('targets subscriber ids given as a comma-separated string', async () => {
    api().post('/api/v1/notifications', { title: 'Hi', subscriber_ids: ['s1', 's2'] }).reply(202, { id: 'n3' });
    const result = await appTester(send, {
      authData,
      inputData: { title: 'Hi', target: 'subscriber_ids', subscriber_ids: 's1, s2' },
    });
    expect(result.id).toBe('n3');
  });

  it('targets a segment', async () => {
    api().post('/api/v1/notifications', { title: 'Hi', segment_id: 'seg1' }).reply(202, { id: 'n4' });
    const result = await appTester(send, { authData, inputData: { title: 'Hi', target: 'segment_id', segment_id: 'seg1' } });
    expect(result.id).toBe('n4');
  });

  it('keeps Pushee merge tags in the title and message', async () => {
    api()
      .post('/api/v1/notifications', { title: 'Hi {{ name | "there" }}', body: 'Order {{order}}', all: true })
      .reply(202, { id: 'n5' });
    const result = await appTester(send, {
      authData,
      inputData: { title: 'Hi {{ name | "there" }}', body: 'Order {{order}}', target: 'all' },
    });
    expect(result.id).toBe('n5');
  });

  it('refuses an audience without values before calling Pushee', async () => {
    await expect(
      appTester(send, { authData, inputData: { title: 'Hi', target: 'external_ids' } }),
    ).rejects.toThrow(/at least one value/);
  });
});

describe('Tag Subscriber', () => {
  setup();

  it('tags one device by subscriber id', async () => {
    const subscriber = samples.subscriber({ id: 's1', tags: { plan: 'enterprise' } });
    api()
      .put('/api/v1/subscribers/s1/tags', { tags: { plan: 'enterprise', beta: null } })
      .reply(200, subscriber);
    const result = await appTester(tag, {
      authData,
      inputData: { lookup_by: 'subscriber_id', subscriber_id: 's1', tags: { plan: 'enterprise' }, remove_tags: ['beta'] },
    });
    expect(result).toMatchObject({ id: 's1', updated_count: 1, subscriber_ids: ['s1'], tags: { plan: 'enterprise' } });
  });

  it('looks up an external id and tags every device', async () => {
    api()
      .post('/api/v1/subscribers/lookup', { external_ids: ['user/42'], verified_only: true })
      .reply(200, {
        data: [{ external_id: 'user/42', subscribers: [{ id: 's1', identity_verified: true }, { id: 's2', identity_verified: true }] }],
        missing: [],
      });
    api().put('/api/v1/subscribers/s1/tags', { tags: { plan: 'pro' } }).reply(200, samples.subscriber({ id: 's1' }));
    api().put('/api/v1/subscribers/s2/tags', { tags: { plan: 'pro' } }).reply(200, samples.subscriber({ id: 's2' }));

    const result = await appTester(tag, {
      authData,
      inputData: { lookup_by: 'external_id', external_id: 'user/42', verified_only: true, tags: { plan: 'pro' } },
    });
    expect(result.updated_count).toBe(2);
    expect(result.subscriber_ids).toEqual(['s1', 's2']);
    expect(result.external_id).toBe('user/42');
  });

  it('fails clearly when no device has the external id', async () => {
    api().post('/api/v1/subscribers/lookup').reply(200, { data: [], missing: ['nobody'] });
    await expect(
      appTester(tag, { authData, inputData: { lookup_by: 'external_id', external_id: 'nobody', tags: { a: 'b' } } }),
    ).rejects.toThrow(/No device has the external id/);
  });
});

describe('Track Event', () => {
  setup();

  it('posts one event in the events batch', async () => {
    api()
      .post('/api/v1/events', {
        events: [
          { name: 'purchase', external_id: 'user-42', properties: { sku: 'PRO-12' }, value: 49.9, notification: 'n1' },
        ],
      })
      .reply(200, { recorded: 1 });
    const result = await appTester(track, {
      authData,
      inputData: { name: 'purchase', external_id: 'user-42', properties: { sku: 'PRO-12' }, value: '49.9', notification_id: 'n1' },
    });
    expect(result).toEqual({ recorded: 1, name: 'purchase', subscriber_id: null, external_id: 'user-42' });
  });

  it('requires exactly one of subscriber id and external id', async () => {
    await expect(
      appTester(track, { authData, inputData: { name: 'x', subscriber_id: 's1', external_id: 'u1' } }),
    ).rejects.toThrow(/exactly one/);
  });
});

describe('Find Subscriber', () => {
  setup();

  it('returns the subscriber', async () => {
    api().get('/api/v1/subscribers/s1').reply(200, samples.subscriber({ id: 's1' }));
    const result = await appTester(findSubscriber, { authData, inputData: { subscriber_id: 's1' } });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('s1');
  });

  it('returns nothing on 404', async () => {
    api().get('/api/v1/subscribers/missing').reply(404, { message: 'Not found.' });
    const result = await appTester(findSubscriber, { authData, inputData: { subscriber_id: 'missing' } });
    expect(result).toEqual([]);
  });

  it('still throws on other errors', async () => {
    api().get('/api/v1/subscribers/s1').reply(500, { message: 'Server Error' });
    await expect(appTester(findSubscriber, { authData, inputData: { subscriber_id: 's1' } })).rejects.toThrow();
  });
});

describe('Find User', () => {
  setup();

  it('percent-encodes the external id', async () => {
    api().get('/api/v1/users/user%2F42%20x').reply(200, { ...samples.user, external_id: 'user/42 x' });
    const result = await appTester(findUser, { authData, inputData: { external_id: 'user/42 x' } });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 'user/42 x', external_id: 'user/42 x', subscriber_count: 1 });
  });

  it('returns nothing on 404', async () => {
    api().get('/api/v1/users/nobody').reply(404, { message: 'Not found.' });
    const result = await appTester(findUser, { authData, inputData: { external_id: 'nobody' } });
    expect(result).toEqual([]);
  });
});
