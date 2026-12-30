/** The app's name will probably change: it is written in one place, and never in an id. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { APP_ID, APP_NAME } from '../capacitor.config';
import { readFiles, ROOT } from './files';

const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');

test('the visible name is only in capacitor.config.ts', () => {
  const files = ['src', 'e2e', 'scripts'].flatMap((dir) => readFiles(dir, /./));
  const rest = ['index.html', 'vite.config.ts', 'package.json'].map((file) => ({ path: file, text: read(file) }));
  for (const file of [...files, ...rest]) {
    assert.ok(!file.text.toLowerCase().includes(APP_NAME.toLowerCase()), `${file.path} contains the app name`);
  }
});

test('the native projects have the same name, id and version', () => {
  const { version } = JSON.parse(read('package.json')) as { version: string };
  const strings = read('android/app/src/main/res/values/strings.xml');
  assert.ok(strings.includes(`<string name="app_name">${APP_NAME}</string>`));
  assert.ok(strings.includes(`<string name="title_activity_main">${APP_NAME}</string>`));
  const testStrings = read('android/app/src/debug/res/values/strings.xml');
  assert.ok(testStrings.includes(`<string name="app_name">${APP_NAME} Test</string>`));
  assert.ok(testStrings.includes(`<string name="title_activity_main">${APP_NAME} Test</string>`));
  assert.ok(read('ios/App/App/Info.plist').includes(`<string>${APP_NAME}</string>`));

  assert.ok(read('android/app/build.gradle').includes(`applicationId "${APP_ID}"`));
  const xcode = read('ios/App/App.xcodeproj/project.pbxproj');
  const values = (key: string) => [...xcode.matchAll(new RegExp(`${key} = ([^;]+);`, 'g'))].map((match) => match[1]);
  assert.deepEqual([...new Set(values('PRODUCT_BUNDLE_IDENTIFIER'))], [APP_ID]);
  assert.deepEqual([...new Set(values('MARKETING_VERSION'))], [version]);
});
