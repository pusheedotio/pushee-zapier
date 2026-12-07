# Pushee for Zapier

[![CI](https://github.com/pusheedotio/pushee-zapier/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pusheedotio/pushee-zapier/actions/workflows/ci.yml)

A [Zapier Platform CLI](https://docs.zapier.com/platform/build-cli/overview) integration for Pushee. It is not listed in the Zapier App Directory: you push it as a **private** integration to your own Zapier account and use it there (and invite your team if you like).

Built on `zapier-platform-core` / `zapier-platform-cli` **19.3.0** (Zapier runs these integrations on Node.js 22; the CLI needs Node.js 22 or newer locally).

## What it does

| Kind | Name | Pushee route | Scope |
| --- | --- | --- | --- |
| Trigger (REST hook) | Notification Sent | webhook `notification.sent` | `webhooks:write` |
| Trigger | Notification Failed | `notification.failed` | `webhooks:write` |
| Trigger | Notification Opened | `notification.opened` | `webhooks:write` |
| Trigger | Notification Action Clicked | `notification.clicked` | `webhooks:write` |
| Trigger | New Subscriber | `subscriber.created` | `webhooks:write` |
| Trigger | Subscriber Updated | `subscriber.updated` | `webhooks:write` |
| Trigger | Subscriber Unsubscribed | `subscriber.unsubscribed` | `webhooks:write` |
| Trigger | New Event | any event types you choose, including the opt-in `delivery.failed` and `email.*` | `webhooks:write` |
| Action | Send Notification | `POST /api/v1/notifications` | `notifications:write` |
| Action | Send SMS | `POST /api/v1/sms` (never retried with an idempotency key: the API has none for SMS) | `sms:write` |
| Action | Send Email | `POST /api/v1/emails` | `emails:write` |
| Action | Tag Subscriber | `PUT /api/v1/subscribers/{id}/tags` (by external id: `POST /api/v1/subscribers/lookup` first) | `subscribers:write` |
| Action | Track Event | `POST /api/v1/events` | `events:write` |
| Search | Find Subscriber | `GET /api/v1/subscribers/{id}` | `subscribers:read` |
| Search | Find User | `GET /api/v1/users/{external_id}` | `users:read` |

Connecting calls `GET /api/v1/ping`, which needs no scope. A key created without a scope list has full access; with a list, give it the scopes of the steps you use. A missing scope shows up in Zapier as "This Pushee REST key lacks the "…" scope".

Searches return nothing (not an error) when Pushee answers 404.

## Connecting

- **REST Key**: an `sk_...` REST key from the dashboard (project, API keys). Not the public app key.

The connection is labelled with the project id.

## Push it to your Zapier account

```bash
npm install
npm test                                 # offline, HTTP is mocked
npx zapier-platform login                # once; writes ~/.zapierrc (never commit it)
npx zapier-platform register "Pushee"    # once; writes .zapierapprc (gitignored)
npx zapier-platform push                 # uploads this version, private to you
```

Then open Zapier, create a Zap and pick **Pushee** (shown as private / "Invite only"). To share it with colleagues: `npx zapier-platform users:add colleague@example.com 1.0.0`. After changing the code, bump `version` in `package.json` and push again; `npx zapier-platform promote <version>` makes it the default version for new Zaps, `migrate` moves existing Zaps.

Check the definition without pushing: `npx zapier-platform validate` (structure and Zapier's style checks; works without logging in, `--without-style` stays offline).

## Triggers and webhook signatures

Each trigger is a REST hook. Turning a Zap on calls `POST /api/v1/webhooks` with Zapier's hook URL, the event types and the description `Zapier`; turning it off calls `DELETE /api/v1/webhooks/{id}`. You see these endpoints in the dashboard under project settings, **Webhooks**. A project has at most 10 endpoints, so at most 10 Pushee-triggered Zaps per project.

The Zap gets the whole event envelope: `id`, `type`, `created_at`, `project_id` and `data` (see [webhooks](https://pushee.io/docs/webhooks)). Zapier de-duplicates on `id`, which Pushee keeps the same across retries.

**Signature verification.** Pushee returns the endpoint's signing secret (`whsec_...`) once, in the answer to `POST /api/v1/webhooks`. Zapier stores that answer as `bundle.subscribeData` and passes it, plus the raw request (`bundle.rawRequest`, where the header arrives as `Http-Pushee-Signature`), to every webhook run. The trigger checks `Pushee-Signature` (`t=<unix>,v1=<HMAC-SHA256 of "<t>.<raw body>">`, any `v1` may match, `t` at most 5 minutes off) and halts the run if it is missing, malformed, stale or wrong. It also ignores event types the Zap did not subscribe to (for example the dashboard's `webhook.test`).

Limits of this:

- It relies on Zapier passing the body byte-for-byte in `bundle.rawRequest.content`. Zapier documents the field as the raw body; this was not tested against live Zapier. If valid events are halted with "signature mismatch", check the Zap's task history.
- A request that takes more than 5 minutes between Pushee signing it and Zapier running the trigger is halted as stale.
- Do **not** rotate the secret of a Zapier endpoint in the dashboard: Zapier keeps the original secret, so once the rotation's grace period ends, every event is halted. To get a new secret, turn the Zap off and on (it subscribes a new endpoint).
- If `subscribeData` has no secret (an endpoint created some other way), events are accepted unverified and a note is written to the Zap's log.

"Test trigger" in the Zap editor shows sample events from the Pushee docs (there is no list endpoint for past events); send a real notification to see a live one.

## Layout

```
index.js                   app definition
src/authentication.js      custom auth (api_key), test = GET /ping
src/middleware.js          Bearer/JSON headers; 401/402/403/422/429 → readable errors
src/lib/signature.js       Pushee-Signature verification
src/lib/samples.js         sample payloads from the REST API reference
src/triggers/events.js     REST hook triggers
src/creates/*.js           Send Notification, Send SMS, Send Email, Tag Subscriber, Track Event
src/searches/*.js          Find Subscriber, Find User
test/                      jest + nock, no network
```

## License

MIT, see [LICENSE](LICENSE).
