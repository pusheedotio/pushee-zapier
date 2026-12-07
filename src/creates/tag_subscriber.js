'use strict';

const { apiUrl, toList, isPlainObject } = require('../lib/api');
const samples = require('../lib/samples');

const buildTags = (z, input) => {
  const tags = {};
  if (isPlainObject(input.tags)) {
    for (const [key, value] of Object.entries(input.tags)) {
      if (key.trim() !== '') tags[key.trim()] = value === undefined ? null : value;
    }
  }
  for (const key of toList(input.remove_tags)) tags[key] = null;
  if (Object.keys(tags).length === 0) {
    throw new z.errors.Error('Enter at least one tag to set or remove.', 'InvalidData', 400);
  }
  return tags;
};

const putTags = async (z, bundle, subscriberId, tags) => {
  const response = await z.request({
    url: apiUrl(`/subscribers/${encodeURIComponent(subscriberId)}/tags`),
    method: 'PUT',
    body: { tags },
  });
  return response.data;
};

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const tags = buildTags(z, input);
  const by = input.lookup_by || 'subscriber_id';
  // Zapier may hand a boolean field over as "true"/"false".
  const verifiedOnly = input.verified_only === true || /^(true|yes|1)$/i.test(String(input.verified_only));

  let ids;
  let externalId = null;
  if (by === 'external_id') {
    externalId = String(input.external_id || '').trim();
    if (!externalId) throw new z.errors.Error('Enter the external id.', 'InvalidData', 400);
    const lookup = await z.request({
      url: apiUrl('/subscribers/lookup'),
      method: 'POST',
      body: { external_ids: [externalId], verified_only: verifiedOnly },
    });
    const entry = (lookup.data.data || []).find((item) => item.external_id === externalId);
    ids = entry ? entry.subscribers.map((subscriber) => subscriber.id) : [];
    if (ids.length === 0) {
      throw new z.errors.Error(
        `No ${verifiedOnly ? 'verified ' : ''}device has the external id "${externalId}".`,
        'NotFound',
        404,
      );
    }
  } else {
    const id = String(input.subscriber_id || '').trim();
    if (!id) throw new z.errors.Error('Enter the subscriber id.', 'InvalidData', 400);
    ids = [id];
  }

  const subscribers = [];
  for (const id of ids) {
    // Sequential on purpose: the tag route shares a per-key write rate limit.
    subscribers.push(await putTags(z, bundle, id, tags));
  }

  return {
    id: subscribers[0].id,
    external_id: externalId,
    updated_count: subscribers.length,
    subscriber_ids: subscribers.map((subscriber) => subscriber.id),
    tags: subscribers[0].tags,
    subscribers,
  };
};

const sampleSubscriber = samples.subscriber({ tags: { plan: 'enterprise', seats: '25' } });

module.exports = {
  key: 'tag_subscriber',
  noun: 'Tags',
  display: {
    label: 'Tag Subscriber',
    description: "Sets or removes tags on a device, or on every device of a user's external id.",
  },
  operation: {
    inputFields: [
      {
        key: 'lookup_by',
        label: 'Find Device By',
        required: true,
        default: 'subscriber_id',
        choices: { subscriber_id: 'Subscriber id (one device)', external_id: 'External id (every device of the user)' },
      },
      { key: 'subscriber_id', label: 'Subscriber Id', required: false, helpText: 'When finding by subscriber id.' },
      {
        key: 'external_id',
        label: 'External Id',
        required: false,
        helpText: 'When finding by external id: the tags are set on each of its devices (the newest 50).',
      },
      {
        key: 'verified_only',
        label: 'Verified Devices Only',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'When finding by external id: only devices that proved the external id with identity verification.',
      },
      {
        key: 'tags',
        label: 'Tags',
        dict: true,
        required: false,
        helpText: 'Tags to set. An empty value removes the tag. Keys: letters, digits and _ . : - (not starting with pushee_).',
      },
      { key: 'remove_tags', label: 'Tags to Remove', list: true, required: false, helpText: 'Tag keys to remove.' },
    ],
    perform,
    sample: {
      id: sampleSubscriber.id,
      external_id: 'user-42',
      updated_count: 1,
      subscriber_ids: [sampleSubscriber.id],
      tags: sampleSubscriber.tags,
      subscribers: [sampleSubscriber],
    },
  },
};
