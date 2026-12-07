'use strict';

const { apiUrl } = require('../lib/api');
const samples = require('../lib/samples');

const perform = async (z, bundle) => {
  const id = String(bundle.inputData.subscriber_id || '').trim();
  if (!id) return [];
  const response = await z.request({
    url: apiUrl(`/subscribers/${encodeURIComponent(id)}`),
    method: 'GET',
    skipThrowForStatus: true,
  });
  // Unknown, malformed, deleted and other projects' ids are all a 404: "not found", not an error.
  if (response.status === 404) return [];
  response.throwForStatus();
  return [response.data];
};

module.exports = {
  key: 'find_subscriber',
  noun: 'Subscriber',
  display: {
    label: 'Find Subscriber',
    description: 'Finds a device by its subscriber id.',
  },
  operation: {
    inputFields: [{ key: 'subscriber_id', label: 'Subscriber Id', required: true }],
    perform,
    sample: samples.subscriber(),
  },
};
