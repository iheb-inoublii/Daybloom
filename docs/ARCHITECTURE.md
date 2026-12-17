# Architecture

```mermaid
flowchart LR
  Browser[Browser client] -->|HTTPS| API[Daybloom Worker]
  API --> SQL[(DB / SQL)]
  API --> Files[(BUCKET / object storage)]
  API -. optional .-> Mail[Email provider]
  API -. optional .-> Push[Web Push]
  Browser <-->|WebRTC| Peer[Other participant]
  Browser -. restricted networks .-> Relay[TURN relay]
  Relay -.-> Peer
```

## Source map

| Location | Responsibility |
| --- | --- |
| `src/v3.js`, `src/v3.css` | Six-section navigation, energy-aware scheduling, quests, focus analytics and CV keywords |
| `src/career.js`, `worker/jobs.js` | Job board normalization, filters, application timeline, lifting reports and monthly review |
| `extension/` | Manifest V3 desktop blocker, popup, timer bridge and session rules |
| `worker/tools3.js` | Calendar generation and password-confirmed account deletion |
| `src/app.js`, `plus.js`, `life.js`, `bloom.js` | Navigation, shared state, daily planning and progress |
| `src/study.js`, `review.js`, `anki-import.js`, `daily.js` | Study material, spaced repetition, imports and due reminders |
| `src/gym.js`, `wellness.js`, `grove.js` | Exercise logs, wellbeing and companion rewards |
| `src/studio*.js`, `calls.js`, `phone.js`, `backup-call.js` | Rooms, media, calling and fallback transport |
| `src/friends.js`, `messaging.js`, `social.js` | Conversations, delivery state, chat media and groups |
| `worker/index.js` | Request routing, application shell and personal data |
| `worker/profiles.js`, `mail.js`, `push.js` | Identity, email workflows and push subscriptions |
| `worker/rooms.js`, `friends.js`, `groups.js`, `community.js` | Room state, membership, messaging and shared profiles |
| `worker/files.js`, `attachments.js` | File access and cleanup |
| `drizzle/` | Ordered SQL migrations |
| `scripts/build.mjs` | Assembles client scripts, styles, embedded resources and Worker routes |

## Development notes

The browser files share a scope. A new source file must be added to the build in dependency order. Avoid duplicate top-level names. Edit source files and rebuild. Generated files under `dist/` are ignored by Git.

The browser queues record updates for synchronization. Personal records, room membership and message receipts use separate server paths. Read state should change only when the conversation is visible. Profile publication and study league participation are separate choices.

Exercise sets hold the date, movement name, load, repetitions, set count and optional session label. Workout history groups by date and normalized label. A blank label keeps old logs usable. The lift chart aggregates one exercise across workouts. The exercise detail chart aggregates by day.

## Verification checklist

Run the build and tests from the [README](../README.md). Use two separate browser contexts with test accounts to verify friend requests, receipt state and file access. Check a narrow screen, a wide screen and reduced motion. For a release, also check offline reload and sync, a real push subscription, and calls across different networks.

The test harness uses temporary SQLite and mock storage. It cannot certify third-party delivery, mobile autoplay rules, or production hosting permissions.
