# Daybloom 4.1 · Owner checklist

Keep the [current website](https://daybloom-study-2v7k.ihebihebiheb.chatgpt.site/). Use [the welcome page](https://daybloom-study-2v7k.ihebihebiheb.chatgpt.site/welcome) to try the guest tour. Your site address and your email sender can be different.

Open **Profile → Security & backups → How to connect services** for the in-app instructions. A configured status means the app can see the required values. Verify delivery separately. Store each secret in the hosting environment's secret settings. Keep secrets out of chat, Git, screenshots and browser code. Check provider pricing and limits before activation. Skip any service that would require an unwanted subscription.

## 1. Email verification and recovery

1. In [Brevo](https://developers.brevo.com/docs/send-a-transactional-email), verify a sender you control. Complete the provider's domain authentication steps if required.
2. Create a transactional API key. Set the site secret **BREVO_API_KEY** to that value and **DAYBLOOM_FROM** to the verified email address alone.
3. Apply the configuration. Open the welcome page in a private window, sign up with a spare inbox and enter the emailed code.
4. Sign out and use Forgot password. Confirm the new password works and the old one fails. Existing password accounts should verify their recovery address before relying on email recovery. ChatGPT sign-ins continue to use ChatGPT account recovery.

## 2. Call relay

1. Follow [Cloudflare's TURN setup](https://developers.cloudflare.com/realtime/turn/generate-credentials/). Check [pricing](https://developers.cloudflare.com/realtime/pricing/) before creating a key.
2. Set **TURN_KEY_ID** to the TURN key ID and **TURN_KEY_API_TOKEN** to that TURN key's secret. Do not use a general account token.
3. Test with one participant on Wi-Fi and one on mobile data. Verify relay use through the browser's WebRTC diagnostics where available. Check audio, video, mute and reconnect. A successful direct call alone does not confirm relay service.

## 3. Background reminders

1. Keep the existing **VAPID_JWK**. Generate a separate long random **CRON_SECRET** using a password manager and save it as a site secret.
2. Use a trusted scheduler that supports secret headers and one-minute intervals. Schedule GET requests to `https://daybloom-study-2v7k.ihebihebiheb.chatgpt.site/api/wake` once a minute with the header `Authorization: Bearer <CRON_SECRET>`. Substitute the actual secret in the scheduler. Do not put it in the URL or logs.
3. Verify that requests without the header are denied. Confirm authenticated requests succeed. Enable notifications per device, send a test, and schedule an actual reminder several minutes ahead. Check delivery with the tab closed. On iPhone, install the site from Safari and open the installed app before enabling notifications. Device settings control sounds.

## 4. Before inviting a larger group

- Confirm owner access and review open safety reports. Check that regular accounts cannot read the owner dashboard.
- Verify a personal backup and download a copy. Restore a disposable test note on a test account. Daily personal copies exclude account credentials, chat and uploaded files. Arrange independent database and file backups before relying on the service for irreplaceable material.
- Have a few volunteers try their first day without instructions. Test signup, one study session, a return visit, private messages, a call and account recovery. Ask where they got stuck. Do not ask for passwords or private records.
- Watch errors, storage usage, provider bills and day-one and day-seven return counts. Test larger traffic separately before a broad launch. Review the privacy notice and community terms for your audience.
