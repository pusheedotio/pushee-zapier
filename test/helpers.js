'use strict';

const nock = require('nock');
const zapier = require('zapier-platform-core');
const App = require('../index');

const BASE = 'https://pushee.io';
const API_KEY = 'sk_test_0123456789';

const appTester = zapier.createAppTester(App);

const authData = { api_key: API_KEY };

const api = () =>
  nock(BASE, { reqheaders: { authorization: `Bearer ${API_KEY}`, accept: 'application/json' } });

const setup = () => {
  beforeAll(() => {
    // Jest gives every test file its own nock copy; only one may patch http/fetch at a time.
    if (!nock.isActive()) nock.activate();
    nock.disableNetConnect();
  });
  afterEach(() => {
    const pending = nock.pendingMocks();
    nock.cleanAll();
    expect(pending).toEqual([]);
  });
  afterAll(() => {
    nock.enableNetConnect();
    nock.restore();
  });
};

module.exports = { App, appTester, authData, api, BASE, API_KEY, setup };
