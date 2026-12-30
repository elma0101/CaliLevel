# Release checklist

For the owner: Google Play internal testing and TestFlight. Nothing here is automatic. **Never commit a signing key, a keystore or a password.**

The one exception is `android/app/test-only.keystore`. It signs the test APK, so that a new one installs over the one before. The repo is public, so **anyone can sign with this key: never use it for a release build**. `npm test` and CI check that the release build does not.

## 1. Before the first upload

- [ ] **Confirm the final name and the app id.** The id `com.elma0101.calisthenics` can never change after the first upload.
  - Name: `APP_NAME` in `capacitor.config.ts`, `app_name` and `title_activity_main` in `android/app/src/main/res/values/strings.xml` and, with "Test" after it, in `android/app/src/debug/res/values/strings.xml`, `CFBundleDisplayName` in `ios/App/App/Info.plist`. `npm test` compares them.
- [ ] Final icon and launch image, in place of Capacitor's defaults.
- [ ] Google Play Console account (one-time fee) and Apple Developer Program (yearly fee). Create the app in both, with the id above.
- [ ] A privacy policy at a public address. Both stores ask for it, also when nothing is collected.

## 2. Encryption questions

The SQLite plugin contains the **SQLCipher encryption library even though the app has encryption off**. The stores ask about encryption for export rules, and **you must answer them yourself**. Do not answer "no encryption" without checking. Read the plugin's README first: https://github.com/capacitor-community/sqlite#readme

## 3. Signing keys

- **Android:** make an upload key once, and keep it and its passwords in a password manager:
  ```bash
  keytool -genkeypair -v -keystore ~/keys/calisthenics-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
  ```
  Use Play App Signing (the default). Sign in Android Studio, or keep the values in `~/.gradle/gradle.properties`, outside the repo.
- **iOS:** let Xcode manage the signing (target App › Signing & Capabilities).

## 4. For every upload

- [ ] **Raise the Android `versionCode`** (`android/app/build.gradle`) **and the iOS build number** (`CURRENT_PROJECT_VERSION`). The stores refuse a number that was used before.
- [ ] For a new version, change `version` in `package.json` and `MARKETING_VERSION` in the Xcode project. `npm test` compares them.
- [ ] CI is green on `main`.
- [ ] Build a normal build, never a test build:
  ```bash
  npm ci
  npm run build:mobile
  npm run check:diagnostics -- android/app/src/main/assets/public
  ```
  - Android: `cd android && ./gradlew bundleRelease`, signed with the upload key.
  - iOS: `npx cap open ios`, then Product › Archive › Distribute App.

## 5. Test on real phones, before each upload

**Test a signed release build.** It is minified and the test APK is not, so it can fail in other ways.

- [ ] Install it over the previous version: the old workouts are still there.
- [ ] Airplane mode: open the app and visit the four tabs.
- [ ] Force stop and open again: nothing is lost.
- [ ] Export, delete all data, import: everything is back.
- [ ] Back button, notch and rounded corners, dark mode, largest text size.
- [ ] Profile does not show Diagnostics.

## 6. Store forms

| Question | Answer in phase 0 |
| --- | --- |
| Data collected or shared | None. Everything stays on the phone |
| Accounts, ads, tracking, analytics | None |
| Deleting data | In the app: Profile › Delete all my data |
| Permissions | Internet (Capacitor's template) and vibration |

`ios/App/App/PrivacyInfo.xcprivacy` declares the use of settings storage and file dates. Check the answers again when a phase adds a feature.
