# CaliLevel

A calisthenics training app that works fully offline: React in a web page, put on phones with Capacitor. The name is a working name.

- [docs/APP_CONTEXT.md](docs/APP_CONTEXT.md): what exists, the structure and its rules. Read it before changing code.
- [docs/RELEASE.md](docs/RELEASE.md): the checklist for the stores.

## Set-up

You need Node 24 (`.nvmrc`). For the Android app also Java 21 and the Android SDK; for iOS a Mac with Xcode.

```bash
npm ci
npx playwright install chromium   # once, for the browser tests
npm run dev
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | The app in the browser, with Diagnostics |
| `npm run typecheck` | TypeScript, also the keys of all texts |
| `npm test` | Unit tests and the rules of the project |
| `npm run e2e` | Browser tests, on a test build that it makes itself |
| `npm run build` | Normal web build, in `dist/` |
| `npm run build:mobile` | Normal build, copied into `android/` and `ios/` |
| `npm run build:mobile:test` | The same with Diagnostics and the test language |
| `npm run check:diagnostics -- dist` | Fails if a normal build contains diagnostics |
| `npm run content:status` | Lists the exercises and roadmaps that are approved, changed since, or never approved |
| `npm run check:content -- dist` | Fails if a normal build contains a text of a draft, or misses an approved one |
| `npm run content:apply-review -- <file>` | Writes the approvals of a review file (see below) |

An APK on your own machine:

```bash
npm run build:mobile:test
cd android && ./gradlew assembleDebug   # app/build/outputs/apk/debug/app-debug.apk
```

## Reviewing the content

1. In a test build, open **Profile › Diagnostics › Review content**. Open each item, then choose **Approve** or **Needs a change**.
2. **Share my review** makes `content-review-YYYY-MM-DD.json`. Bring it to the computer.
3. `npm run content:apply-review -- <file>` writes the approvals to `src/content/approvals.json`, and prints the notes. It never changes a text.
4. Commit `approvals.json`. When the roadmap and all of its exercises are approved, a normal build contains it.

## The test APK from CI

1. On GitHub, open **Actions › CI** and choose a run (you must be signed in).
2. Under **Artifacts**, download `calisthenics-test-apk` and unzip it.
3. Install `app-debug.apk` on the phone.

It is the app "CaliLevel Test" (`com.elma0101.calisthenics.test`), next to the store version and with its own data. Every run signs with the same key, so a new test APK installs over the one before and keeps its workouts. The run's summary shows the fingerprint of the certificate.

The key is `android/app/test-only.keystore`. It is public, so it only ever signs test builds.

The iOS simulator build is started by hand: **Actions › CI › Run workflow**.
