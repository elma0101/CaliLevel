# App context

The memory of the project, for the owner and the next developer or agent. **Update it in every pull request.**

## 1. Product

A calisthenics app with three paths: Skills, Endurance and Weighted. People use it in parks, with bright sun, chalky hands and bad signal. So it works fully offline, and **a logged set must never be lost**. There is no server, no account, no analytics and no ads.

## 2. What exists

- Four tabs: Today (empty), Paths (three descriptions, and the roadmaps of this build), History (saved workouts), Profile.
- Storage of workouts, settings, backup export and import, deletion of all data.
- The content of the muscle-up roadmap: 15 exercises, checked at every build, with a page for the roadmap and for each exercise. A normal build has only what the owner approved.
- English texts, ready for other languages.
- Diagnostics, in test builds only: test language, test workouts, facts about the storage, a check of the storage, the review of the content.

Nothing creates real workouts yet: circuits, programs, a session player, timers and reminders come in later phases.

## 3. Structure

React 19, TypeScript 7 (strict), Vite 8, Tailwind CSS 4, Capacitor 9, Node 24, npm.

```
src/app/         Start-up, routes, tabs, back button, error screens
src/features/    today, paths, history, profile, diagnostics
src/core/        Pure TypeScript: records and checks, store interfaces, backup, routes, dates;
                 content/: types, checks and approval of the content
src/content/     Exercises and roadmaps: JSON files, and index.ts for the app
src/platform/    Everything that touches Capacitor or browser storage
src/ui/          Shared interface pieces, tokens.css (the look), styles.css
src/i18n/        Set-up and locales/en/*.json
tests/           Tests of the rules of the project, and test helpers
e2e/             Browser tests (Playwright)
scripts/         Checks of finished builds; content/: reading the content, and its Vite plugin
```

Rules that tests enforce:
- `core/` imports only `core/`. Only `platform/` imports Capacitor or `idb`. A feature never imports another feature.
- Only logical classes (`ms-`, `text-start`), because of right-to-left languages.
- Text contrast of at least 4.5:1 for the colours in `tokens.css`. In the browser tests: buttons of at least 48 px, nothing cut at 360 px wide or with text at 200 %.
- The app's name is written only in `capacitor.config.ts` (`APP_NAME`) and the native files. It never appears in an id, a storage key or a file format.
- `MemorySessionStore` is used only in tests.

Keep files under about 300 lines.

**Start-up** (`app/start.tsx`): texts, diagnostics (test builds), settings, then the store. `StoreGate` opens the store (after 2 seconds it says so in one line) and shows the app, or an error screen with "Try again". Features receive the store and settings as props and never create them.

**Pages** open over a tab and over each other: `#/paths/muscle-up/strict-pull-up`. `app/pages.ts` lists the pages of this build (those of the test tools come from `features/diagnostics`); any other address leads to Today. `PageStack` keeps the pages under the open one, hidden, so going back finds the same scroll position and focus. A link to an easier or harder exercise replaces the open one.

**Back button:** close the sheet, go up one page, go to Today, exit (`core/backNavigation.ts`).

## 4. Storage of workouts

- `core/session.ts`: the record `WorkoutSession` and `parseSession`, which checks every field. Weights are whole grams.
- `core/sessionStore.ts`: the interface. Its three stores pass the same tests: `SqliteSessionStore` (app), `IndexedDbSessionStore` (web), `MemorySessionStore` (tests).
- One row per session. `body` is the whole session as JSON, and it is the truth. The other columns are for searching.
- A write resolves only when the data is written, and a failure reaches the user. No delayed save, no fallback to another storage. All calls go through one queue, in order.
- A damaged record is skipped, counted and kept.
- `merge(sessions)` is the import of a backup. It reads and writes in one task of the queue, so no set can be saved in between and then be overwritten.
- **Changing the schema:** add a step to `SCHEMA_STEPS` in `platform/storage/schema.ts` (and a block in the IndexedDB store). Never edit a step that has shipped. A database newer than the app is refused and left untouched.
- **Changing the record:** raise `schemaVersion`, and make `parseSession` accept the old versions too.

**The SQLite plugin** (`capacitorSqlDriver.ts`, read from the source of 9.0.0; read it again before an update):
- **Only one `SQLiteConnection` in the whole app** (`sqliteConnections.ts`). `checkConnectionsConsistency()` closes every native connection that its own instance does not know, so a second instance would close the open workouts.
- Connection version 1 without upgrade statements, so `user_version` is ours.
- `run`, `execute` and `executeSet` open their own transaction by default.
- `executeSet` needs a flat list of `values` in every item, and never an empty set.
- After a WebView reload, `checkConnectionsConsistency()` closes the old native connection.
- Never have columns `last_modified` and `sql_deleted` together. Never write the word "returning" in a statement.
- It contains the SQLCipher library even though encryption is off. Its two biometric permissions are removed in `AndroidManifest.xml`.

**Check storage** (Diagnostics; `features/diagnostics/checkStorage.ts` and `platform/storage/checkTarget.ts`) runs the store on the device's real database: the unit tests use Node's SQLite, not the plugin. It works in its own database, `training_check`, empties it at the end, and never opens `training`. Add a check there when the store gets a new ability.

**Phone backups:** the workouts stay on the phone. Android: `data_extraction_rules.xml` (12 and newer: no cloud, but direct transfer is allowed) and `backup_rules.xml` (older: nothing). iOS: `iosExcludeFromBackup`.

## 5. Content

```
src/content/
  exercises.json          Facts without language: id, kind, equipment, joints, links
  roadmaps/<id>.json      Steps, sets and standards
  texts/<language>/       exercises.json and roadmaps.json, by id
  approvals.json          What the owner approved
  ids.json                Every id ever published
```

**The coaching texts, sets and standards belong to the owner.** Never write, reword or complete one, and never approve one, also not to make a test pass. Tests use made-up content (`tests/content/madeUp.ts`).

- **Ids are for ever.** People's histories point to them (`LoggedSet.exerciseId`). Never rename, reuse or remove one. The checks compare the content with `ids.json`.
- **Checks:** `validateContent` (`core/content/validate.ts`) returns every problem at once, with file, id and field. It runs in `npm test` and stops every build.
- **Approval:** an item is an exercise or a roadmap in one language, such as `exercise/strict-pull-up/en`. Its fingerprint is the SHA-256 of `{facts, texts}` as JSON with sorted keys. It is approved while `approvals.json` has that same fingerprint: any change to a text or a number makes it a draft again. A new field in a file changes its fingerprint too. `npm run content:status` shows the state.
- **Normal builds** have a roadmap only if it and all of its exercises are approved in that language. The Vite plugin (`scripts/content/plugin.ts`) replaces each file by its approved part. **Test builds** have everything, and `virtual:content-review` gives the state of each item. `npm run check:content` proves both in CI.
- App code imports `src/content/index.ts` only, never the JSON files. `textsIn` finds the texts of an item in the language of the user.
- **Sets and standards in words** come from the numbers (`features/paths/wording.ts`) and `paths.json`. `counted` in the texts of an exercise is its name after a number, for each plural form of the language: "8 strict pull-ups". The checks ask for it when a standard counts the reps. It is shown on the roadmap, but approved with the exercise.
- **Review** (test builds): the page of a draft has a bar with Approve and Needs a change. The answers are under the key `content_review_v1`, apart from the settings and the workouts. An answer has the fingerprint of what the owner saw, so it does not count for a later text. Until the saved answers are read, nothing can be saved over them: the pages offer "Try again". A saved value that is not a list of answers is first copied to `content_review_v1_damaged_1` (then `_2`, …). The rules are in `core/content/review.ts`; `npm run content:apply-review` writes the approvals.
- Videos, pictures and session plans never go into `exercises.json`, the roadmap files or the texts. They get files of their own, linked by exercise or roadmap id, with their own approval. A new field in an approved item would make it a draft again, and the owner would have to approve everything a second time.

**To add an exercise:**
1. Get its facts and texts from the owner.
2. Add the facts to `exercises.json`, the texts to `texts/en/exercises.json` under the same id, and the id to `ids.json`.
3. Use it in a roadmap. That changes the roadmap, so the owner approves the roadmap again too.
4. Run `npm test`.

A new roadmap or language also needs its import in `index.ts`; a test finds it when it is missing.

## 6. Settings

`language` and `lastBackupDate`, under the key `app_settings_v1`: Preferences in the app, `localStorage` on the web. Missing or wrong values become the defaults. The web version ignores write errors, so never use it for workouts.

## 7. Backup file

`{ app: 'calisthenics-app', format: 1, exportedAt, settings, sessions }`, named `training-backup-YYYY-MM-DD.json`. Rules in `core/backup.ts`:
- The whole file is checked before anything is written. One invalid session refuses the file. The limit is 20 MB.
- Import merges by `id`: the newer `updatedAt` wins, and the phone wins when they are equal. Nothing is deleted. The rules are in `mergeRecords` (`platform/storage/records.ts`), for all three stores.
- The language is imported, the last backup date is not.
- Closing the share sheet does not count as a backup.

## 8. Languages

- Every text is in `src/i18n/locales/en/`. A missing key fails the type check. Use plurals (`_one`, `_other`) and `{{count, number}}`; dates go through `formatDay`.
- The test language also changes the content texts, including lists.
- To add a language: its files, an entry in `i18n/`, and in the list of `ProfileScreen`. The language row appears when there are two.
- The test language (`en-XB`) is made from English: right to left, longer, in `⟦ ⟧`. The browser tests use it to find texts written in the code.

## 9. Builds

`__DIAGNOSTICS__` is on in `npm run dev` and in test builds, off in normal builds. `scripts/check-diagnostics.ts` proves it in CI.

The browser tests use two builds in which nothing is approved (`--mode …nothing-approved`): a test build, and a normal one. So they do not depend on what the owner approves.

The Android debug build is a separate app: id with `.test`, "Test" in its name, its own data. It is signed with `android/app/test-only.keystore`, which is public and **must never sign a release build** (`tests/signing.test.ts` and CI check it).

The version is in `package.json`; Android reads it, and a test compares the iOS one.

## 10. Known limits

- The app icon and launch image are Capacitor's defaults until the design phase.
- An exported file stays in the app's cache folder until the phone clears it.
- Import reads the whole file into memory, hence the limit of 20 MB.
- On Android 11 and older, a transfer to a new phone does not copy the workouts: the user needs a backup file.
