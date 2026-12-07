'use strict';

const { apiUrl } = require('../lib/api');
const samples = require('../lib/samples');

const perform = async (z, bundle) => {
  const externalId = String(bundle.inputData.external_id || '').trim();
  if (!externalId) return [];
  const response = await z.request({
    // The external id is percent-encoded in the path (`user/42` is `user%2F42`).
    url: apiUrl(`/users/${encodeURIComponent(externalId)}`),
    method: 'GET',
    skipThrowForStatus: true,
  });
  if (response.status === 404) return [];
  response.throwForStatus();
  // Users have no id of their own; the external id is the key.
  return [{ id: response.data.external_id, ...response.data }];
};

module.exports = {
  key: 'find_user',
  noun: 'User',
  display: {
    label: 'Find User',
    description: 'Finds a user (every device and alias under one external id) by external id.',
  },
  operation: {
    inputFields: [{ key: 'external_id', label: 'External Id', required: true, helpText: 'Your id for the user.' }],
    perform,
    sample: { id: samples.user.external_id, ...samples.user },
  },
};
