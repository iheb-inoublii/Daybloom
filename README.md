# Daybloom 4.1 · Public Beta

**A planner, study companion and workout log in one place.** Created by **Iheb Inoubli**.

[Open Daybloom](https://daybloom-study-2v7k.ihebihebiheb.chatgpt.site/) · [User guide](docs/USER_GUIDE.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) · [Project history](docs/HISTORY.md)

I started Daybloom to answer two questions at the end of a busy day. What did I actually get done? What should I work on tomorrow? I wanted my German vocabulary, job preparation, focus sessions and gym progress to fit into the same daily routine.

## What's new in 4.1

[Sketch Sprint](docs/USER_GUIDE.md#sketch-sprint) lets artists expand the canvas, zoom in and pan while the turn timer stays visible.

[Mr White](docs/USER_GUIDE.md#mr-white) supports up to ten game rounds, one to five talking rounds before voting and 800 secret words. Random starters never give two clues in a row. Phone players can collapse game chat while keeping clues visible.

The [latest updates](docs/HISTORY.md) add illustrated Home quotes that rotate every four hours, pet visits, hands-free German practice, voice message improvements and simpler navigation on small screens. In the [user guide](docs/USER_GUIDE.md), see where to find Tools, filters and account controls. Existing hosts should apply migration 0023 and review the [optional German coach setup](docs/DEPLOYMENT.md#online-german-coach).

[Try the guest preview](https://daybloom-study-2v7k.ihebihebiheb.chatgpt.site/welcome) or read the [beta user guide](docs/USER_GUIDE.md). The preview uses sample tasks and a German flashcard. It saves nothing.

- Build a first-day plan, schedule a study session and exchange text flashcards.
- Choose a study topic to share with friends and review a monthly progress story.
- Check a backup before recovery and send feedback to the site owner.
- Sync changed personal records after the initial load, with less frequent checks while idle.

Hosting an existing installation? Read the [migration instructions](docs/DEPLOYMENT.md) before deploying. The [owner checklist](docs/BETA_SETUP.md) explains email, call relays, background alerts and launch testing.

![Earlier Daybloom dashboard with sample tasks](docs/screenshots/dashboard.png)

## Eight apps, one account

One account, eight mini apps. Open **My apps** to search for a tool or pin an app to Home. The [updated guide](docs/USER_GUIDE.md) covers shortcuts, widgets and the new navigation. Earlier screenshots show the previous dashboard.

## A day with Daybloom

| Goal | Where to start | What you can track |
| --- | --- | --- |
| Organize the day | Today → Plan my day | Energy, available hours, fixed commitments and deadlines |
| Find work | Career → Find jobs | Preferences, CV keyword overlap, applications and interviews |
| Reduce distractions | Focus → Blocker | [Desktop extension and iPhone setup](docs/FOCUS.md) |
| Study a topic | Study Center or Notes & quiz | Exam dates, flashcard reviews, mistakes and recall history |
| Practice German | German → A1 – C2 | Vocabulary, listening and spoken answers |
| Work with friends | Friends or Study rooms | Group chats, shared timers, music and video calls |
| Track lifting | Health → Fitness → Progress | Top sets, personal records, volume and muscle distribution |
| Reflect | Today → Weekly recap | Study time, workouts, reviews, habits and XP |

<details>
<summary>See the phone layout and lifting dashboard</summary>

<img src="docs/screenshots/mobile.png" width="300" alt="Today in dark mode on a phone-sized screen">

![Fitness progress with exercise comparisons and set distribution](docs/screenshots/fitness.png)

Screenshots use sample entries from the local test environment.

</details>

## Run a local preview

Use Node.js 24 and run these commands from the repository root. The build uses checked-in dependencies and Node built-ins.

```sh
node scripts/build.mjs
node scripts/validate-artifact.mjs
node scripts/preview.mjs
```

Open [the local signup page](http://127.0.0.1:4286/signup) and create a disposable test account. The preview binds to loopback. Its database and uploads disappear when the process stops. Use a separate browser profile for a second participant. Restart after rebuilding.

With npm available, `npm start` builds and launches the preview. No install step is needed.

## Run the tests

```sh
node scripts/build.mjs
node scripts/validate-artifact.mjs
node --test --test-concurrency=1 tests/*.test.mjs
```

Alternatively run `npm test`. The tests exercise the application against temporary SQLite databases and simulated services. Browser permissions, cross-network media and real email delivery need separate checks.

## How it works

The client uses JavaScript, CSS, SVG and browser APIs. A JavaScript Worker serves the app and authenticated API. SQL migrations define the persistent data model. Object storage holds uploads and backups. The build assembles the application into a Worker module and a deployment manifest.

The hosted application and this Git repository are separate. Pushing code here does not update the live site. GitHub Pages alone cannot run the Worker or database. [Deployment requirements](docs/DEPLOYMENT.md) cover the infrastructure and optional integrations.

## Ownership and credits

Iheb Inoubli created and directs Daybloom. Development included assistance from OpenAI Codex. The original source history and third-party notices are preserved. See [Third-party components](docs/THIRD_PARTY.md) before redistributing any part of the project.
