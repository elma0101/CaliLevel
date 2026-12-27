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

An APK on your own machine:

```bash
npm run build:mobile:test
cd android && ./gradlew assembleDebug   # app/build/outputs/apk/debug/app-debug.apk
```

## The test APK from CI

1. On GitHub, open **Actions › CI** and choose a run (you must be signed in).
2. Under **Artifacts**, download `calisthenics-test-apk` and unzip it.
3. Install `app-debug.apk` on the phone.

Each run signs with a different test key. If Android refuses to install it over an older one, export a backup, uninstall the old app, then install and import.

The iOS simulator build is started by hand: **Actions › CI › Run workflow**.
