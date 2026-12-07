# Changelog

## 1.1.0

- New action **Send SMS** (`POST /api/v1/sms`, scope `sms:write`): to all subscribed numbers, phone numbers, external ids, SMS subscriber ids or a saved segment, optionally scheduled. No idempotency key (the API has none for SMS sends).
- New action **Send Email** (`POST /api/v1/emails`, scope `emails:write`): HTML email to addresses, external ids, contact ids, a saved segment or all contacts, with merge values, preheader, kind, schedule and an optional idempotency key.
- Fix: merge tags such as `{{ name | "there" }}` in a notification's title and message were removed before the request was sent (Zapier's request layer strips `{{...}}` from object bodies); the body is now sent as JSON text.
- The "New Event" triggers offer every webhook event type.

## 1.0.0

- First release: Send Notification, Tag Subscriber and Track Event actions, Find Subscriber and Find User searches, and webhook triggers with signature checks.
