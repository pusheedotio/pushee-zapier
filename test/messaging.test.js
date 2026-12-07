'use strict';

const { App, appTester, authData, api, setup } = require('./helpers');

const sendSms = App.creates.send_sms.operation.perform;
const sendEmail = App.creates.send_email.operation.perform;

describe('Send SMS', () => {
  setup();

  it('sends to phone numbers without an idempotency key and unwraps the answer', async () => {
    api()
      .post('/api/v1/sms', { body: 'Your code is 123456', to: { phone_numbers: ['+4915112345678', '+4915198765432'] } })
      .reply(202, function () {
        expect(this.req.headers['idempotency-key']).toBeUndefined();
        return { data: { id: 'sms1', status: 'queued' } };
      });
    const result = await appTester(sendSms, {
      authData,
      inputData: { body: 'Your code is 123456', target: 'phone_numbers', phone_numbers: '+4915112345678, +4915198765432' },
    });
    expect(result).toEqual({ id: 'sms1', status: 'queued' });
  });

  it('sends to everyone by default and passes send_at', async () => {
    api().post('/api/v1/sms', { body: 'Sale', to: { all: true }, send_at: '2026-12-08T10:00:00+00:00' }).reply(202, { data: { id: 'sms2' } });
    const result = await appTester(sendSms, { authData, inputData: { body: 'Sale', send_at: '2026-12-08T10:00:00+00:00' } });
    expect(result.id).toBe('sms2');
  });

  it('targets a segment', async () => {
    api().post('/api/v1/sms', { body: 'Hi', to: { segment_id: 'seg1' } }).reply(202, { data: { id: 'sms3' } });
    const result = await appTester(sendSms, { authData, inputData: { body: 'Hi', target: 'segment_id', segment_id: 'seg1' } });
    expect(result.id).toBe('sms3');
  });

  it('refuses an audience without values before calling Pushee', async () => {
    await expect(appTester(sendSms, { authData, inputData: { body: 'Hi', target: 'external_ids' } })).rejects.toThrow(/at least one value/);
  });
});

describe('Send Email', () => {
  setup();

  it('sends to addresses with merge values and an idempotency key and unwraps the answer', async () => {
    api()
      .matchHeader('idempotency-key', 'receipt-A-1001')
      .post('/api/v1/emails', {
        subject: 'Your receipt',
        html: '<p>Order {{ order }} is paid.</p>',
        data: { order: 'A-1001' },
        to: ['ada@example.com'],
      })
      .reply(202, { data: { id: 'e1', status: 'queued' } });
    const result = await appTester(sendEmail, {
      authData,
      inputData: {
        subject: 'Your receipt',
        html: '<p>Order {{ order }} is paid.</p>',
        to: 'ada@example.com',
        data: { order: 'A-1001', ' ': 'x' },
        idempotency_key: 'receipt-A-1001',
      },
    });
    expect(result).toEqual({ id: 'e1', status: 'queued' });
  });

  it('sends a campaign to all contacts', async () => {
    api()
      .post('/api/v1/emails', { subject: 'News', html: '<p>Hi</p>', kind: 'campaign', all_contacts: true })
      .reply(202, { data: { id: 'e2' } });
    const result = await appTester(sendEmail, {
      authData,
      inputData: { subject: 'News', html: '<p>Hi</p>', kind: 'campaign', target: 'all_contacts' },
    });
    expect(result.id).toBe('e2');
  });

  it('refuses an audience without values before calling Pushee', async () => {
    await expect(
      appTester(sendEmail, { authData, inputData: { subject: 'Hi', html: '<p>Hi</p>', target: 'contact_ids' } }),
    ).rejects.toThrow(/at least one value/);
  });
});
