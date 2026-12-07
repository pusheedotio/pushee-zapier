'use strict';

const authentication = require('./src/authentication');
const middleware = require('./src/middleware');
const { triggers } = require('./src/triggers/events');
const sendNotification = require('./src/creates/send_notification');
const tagSubscriber = require('./src/creates/tag_subscriber');
const trackEvent = require('./src/creates/track_event');
const sendSms = require('./src/creates/send_sms');
const sendEmail = require('./src/creates/send_email');
const findSubscriber = require('./src/searches/find_subscriber');
const findUser = require('./src/searches/find_user');

const byKey = (items) => Object.fromEntries(items.map((item) => [item.key, item]));

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,

  authentication,
  beforeRequest: middleware.befores,
  afterResponse: middleware.afters,

  flags: {
    // Let afterResponse see 429s so it can raise a ThrottledError with Pushee's Retry-After.
    throwForThrottlingEarly: false,
    // Keep empty values: an empty tag value means "remove this tag". The steps trim and skip empties themselves.
    cleanInputData: false,
  },

  triggers: byKey(triggers),
  creates: byKey([sendNotification, sendSms, sendEmail, tagSubscriber, trackEvent]),
  searches: byKey([findSubscriber, findUser]),
};
