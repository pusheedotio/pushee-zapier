'use strict';

const { apiUrl } = require('./lib/api');

const test = async (z, bundle) => {
  const response = await z.request({ url: apiUrl('/ping'), method: 'GET' });
  return response.data;
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'api_key',
      label: 'REST Key',
      type: 'password',
      required: true,
      helpText:
        'A REST key (`sk_...`) from the Pushee dashboard (project, API keys). Give it the scopes of the steps you use, see the integration README.',
    },
  ],
  test,
  connectionLabel: 'Project {{bundle.inputData.project}}',
};
