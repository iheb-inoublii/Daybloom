# Running Daybloom

## Upgrading from 4.0 to 4.1

1. Back up the SQL database and object storage independently. Verify restoration on a separate test installation.
2. Apply pending SQL migrations in order. [0022_beta.sql](../drizzle/0022_beta.sql) adds a change index and feedback records. [0023_playdates.sql](../drizzle/0023_playdates.sql) adds garden playdates linked to friend threads. Skip migrations already applied by the host.
3. Deploy the matching Worker and browser build together. For local checks, run the build, then `node --test tests/beta.test.mjs` and the full suite. Use disposable accounts to check edits and deletions across two tabs.
4. Follow the [owner checklist](BETA_SETUP.md). Verify owner access, check that reports are private and test recovery before expanding the beta.

## Online German coach

1. For optional Gemma 4 conversations, set the Worker binding `CF_AI_ACCOUNT_ID` and store `CF_AI_TOKEN` as a server secret with Workers AI access for that account. The [example file](../.env.example) contains names only. Keep real values outside version control and browser code.
2. Deploy and send a short German message from a test account. Check the reply, coaching feedback and remaining turns. Verify the owner dashboard registers usage. Test voice mode over HTTPS with microphone permission.
3. The [Worker](../worker/german.js) reserves up to 8 requests per minute and 60 per UTC day per user, with 1,800 requests per UTC day shared across the installation. Failed upstream requests can consume a turn. These application limits do not guarantee free provider usage. Check your Cloudflare plan separately.

If rollback is necessary, keep the additive tables and backups. Clients should reload for a full sync after switching versions. Older Workers do not record changes in the 4.1 index.

## Local development

Use Node.js 24. From the repository root run `node scripts/build.mjs`, then `node scripts/preview.mjs`. The server binds to `127.0.0.1:4286`. Set the PORT environment variable to use another port. The preview creates an in-memory database from the migrations and temporary object storage. Use a disposable account. Never expose this preview server to the internet.

## Worker deployment

1. Build with `node scripts/build.mjs`. Run `node scripts/validate-artifact.mjs` and the test suite. The entry point is `dist/server/index.js`.
2. Provision a separate deployment with D1-compatible SQL storage bound as **DB** and R2-compatible object storage bound as **BUCKET**. The project ID in `.openai/hosting.json` belongs to the original Sites deployment. Replace it with your own identifier for an independent deployment.
3. Apply the numbered SQL files in `drizzle/` once, in ascending order. Back up existing data before migrations. Keep a record of applied files.
4. Serve the Worker on HTTPS at the root of its own origin. Configure the ingress to remove any client-supplied `oai-authenticated-user-id` header. Only a trusted identity gateway may populate it. Without a trusted gateway, strip the header and use Daybloom accounts. Do not expose a raw Worker route that bypasses these rules.
5. Configure the optional integrations below in the host's secret manager. Keep credentials, backups and exports outside the repository. Never place private keys in browser code.
6. Verify account isolation, uploads, media permissions, notification delivery and sign-out using test accounts. The hosted database and live user uploads are separate from this source tree.

## Optional integrations

| Capability | Server configuration | Verification |
| --- | --- | --- |
| Verification and reset email | `DAYBLOOM_FROM` and one of `BREVO_API_KEY` or `RESEND_API_KEY` | Verify the sender with the provider. Test a new signup and a reset with a disposable inbox. |
| Web Push | `VAPID_JWK` as a private P-256 JWK in JSON | Enable notifications on each device and send a test. Keep the key stable across deployments. |
| Scheduled reminders | `CRON_SECRET` and Web Push | Schedule authenticated GET requests to `/api/wake` using a Bearer authorization header. Never put this value in a URL. |
| Cloudflare TURN | `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` | Test two participants on different networks. |
| Alternate TURN | `TURN_URL` and `TURN_SECRET` | Use a compatible time-limited credential service. |
| Spotify | Public client ID in the in-app Spotify settings | Register the site's `/spotify-callback` redirect URI. Full playback requires a compatible account. Never enter a client secret. |

External services can have usage limits or charges. The local preview does not provision them. Push behavior depends on the device, browser and notification permissions. Audio and video require user consent.

## Upgrading from Daybloom 2.0

Apply migrations 0014 and 0015 in order for timer checks and calendar subscriptions. Both store digests of separate revocable keys. Suppress query strings in access logs and error reporting. Never publish live private URLs, real account exports or secret values in issues or screenshots.

The public vacancies endpoint reads fixed Arbeitnow and Greenhouse feeds. If a feed fails, the browser can request those public endpoints directly. The providers may see the browser’s IP address. Search criteria and pasted CV text are processed locally. Keep the Worker’s connection policy aligned with the feed hosts.

The desktop blocker is scoped to the production hostname. See [Focus tools](FOCUS.md) before deploying a fork. The in-memory preview cannot provide durable subscriptions. Test real calendar clients and iPhone automations with a separate HTTPS test account.
