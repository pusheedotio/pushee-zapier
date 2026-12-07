'use strict';

const { apiUrl, isPlainObject } = require('../lib/api');

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const subscriberId = String(input.subscriber_id || '').trim();
  const externalId = String(input.external_id || '').trim();
  if ((subscriberId === '') === (externalId === '')) {
    throw new z.errors.Error('Enter either a subscriber id or an external id (exactly one).', 'InvalidData', 400);
  }

  const event = { name: String(input.name || '').trim() };
  if (subscriberId) event.subscriber_id = subscriberId;
  else event.external_id = externalId;

  if (isPlainObject(input.properties) && Object.keys(input.properties).length) event.properties = input.properties;

  if (input.value !== undefined && input.value !== null && input.value !== '') {
    const value = Number(input.value);
    if (!Number.isFinite(value)) throw new z.errors.Error('Value must be a number.', 'InvalidData', 400);
    event.value = value;
  }
  if (input.notification_id) event.notification = String(input.notification_id).trim();

  const response = await z.request({
    url: apiUrl('/events'),
    method: 'POST',
    body: { events: [event] },
  });
  return { ...response.data, name: event.name, subscriber_id: event.subscriber_id || null, external_id: event.external_id || null };
};

module.exports = {
  key: 'track_event',
  noun: 'Event',
  display: {
    label: 'Track Event',
    description: 'Records a custom event (for example a purchase) for a device or a user.',
  },
  operation: {
    inputFields: [
      {
        key: 'name',
        label: 'Event Name',
        required: true,
        helpText: '1 to 64 characters: letters, digits and _ . : -. Names starting with pushee_ are reserved.',
      },
      { key: 'subscriber_id', label: 'Subscriber Id', required: false, helpText: 'The device. Enter this or an external id.' },
      {
        key: 'external_id',
        label: 'External Id',
        required: false,
        helpText: 'Your user id. The event counts for each active device of the user. Enter this or a subscriber id.',
      },
      {
        key: 'properties',
        label: 'Properties',
        dict: true,
        required: false,
        helpText: 'At most 20 flat properties.',
      },
      { key: 'value', label: 'Value', type: 'number', required: false, helpText: 'For example the amount of a purchase.' },
      {
        key: 'notification_id',
        label: 'Notification Id',
        required: false,
        helpText: 'The notification the user opened the app from, to count the event as its outcome.',
      },
    ],
    perform,
    sample: { recorded: 1, name: 'purchase', subscriber_id: null, external_id: 'user-42' },
  },
};
