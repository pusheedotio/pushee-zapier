'use strict';

const { App, appTester, authData, api, setup } = require('./helpers');

describe('authentication', () => {
  setup();

  it('pings with the bearer key and returns the project', async () => {
    api().get('/api/v1/ping').reply(200, { project: '01jf0x8y7z6a5b4c3d2e1f0g9h' });
    const result = await appTester(App.authentication.test, { authData });
    expect(result).toEqual({ project: '01jf0x8y7z6a5b4c3d2e1f0g9h' });
    expect(App.authentication.connectionLabel).toContain('{{bundle.inputData.project}}');
  });


  it('explains a 401', async () => {
    api().get('/api/v1/ping').reply(401, { message: 'Unauthenticated.' });
    await expect(appTester(App.authentication.test, { authData })).rejects.toThrow(/rejected the REST key/);
  });

  it('names the missing scope on a 403', async () => {
    api()
      .post('/api/v1/events')
      .reply(403, { message: 'This API key lacks the events:write scope.', required_scope: 'events:write' });
    await expect(
      appTester(App.creates.track_event.operation.perform, {
        authData,
        inputData: { name: 'purchase', external_id: 'user-42' },
      }),
    ).rejects.toThrow(/lacks the \\"events:write\\" scope|lacks the "events:write" scope/);
  });

  it('lists 422 field errors', async () => {
    api()
      .post('/api/v1/events')
      .reply(422, {
        message: 'bad',
        errors: { 'events.0.name': ['The events.0.name field must be 1 to 64 characters.'] },
      });
    await expect(
      appTester(App.creates.track_event.operation.perform, {
        authData,
        inputData: { name: 'bad name', external_id: 'user-42' },
      }),
    ).rejects.toThrow(/events\.0\.name: The events\.0\.name field must be 1 to 64 characters/);
  });

  it('turns a 429 into a ThrottledError with Retry-After', async () => {
    api().get('/api/v1/ping').reply(429, { message: 'Too Many Attempts.' }, { 'Retry-After': '17' });
    const error = await appTester(App.authentication.test, { authData }).catch((e) => e);
    expect(error.name).toBe('ThrottledError');
    expect(JSON.parse(error.message)).toEqual({
      message: 'Pushee rate limit reached (429). Zapier will retry later.',
      delay: 17,
    });
  });
});
