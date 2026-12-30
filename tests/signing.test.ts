/** The key in the repo is public. It may sign the test APK, and never a release build. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './files';

const KEYSTORE = 'test-only.keystore';

/** The text between the braces of the first `name {` in `code`. */
function block(code: string, name: string): string {
  const start = new RegExp(`(^|\\s)${name}\\s*\\{`).exec(code);
  assert.ok(start, `no block ${name}`);
  const from = start.index + start[0].length;
  let depth = 1;
  for (let i = from; i < code.length; i++) {
    if (code[i] === '{') depth += 1;
    if (code[i] === '}') depth -= 1;
    if (depth === 0) return code.slice(from, i);
  }
  throw new Error(`the block ${name} does not end`);
}

function problems(gradle: string): string[] {
  const code = gradle.replace(/^\s*\/\/.*$/gm, '');
  const found: string[] = [];
  const buildTypes = block(code, 'buildTypes');
  if (!/^\s*signingConfig signingConfigs\.testOnly$/m.test(block(buildTypes, 'debug'))) found.push('the debug build does not use the test key');
  if (/testOnly|test-only|initWith|signingConfigs\.debug/.test(block(buildTypes, 'release'))) found.push('the release build uses the test key');
  // One definition and one use: nothing else in the file can give it to the release build.
  if (code.split('testOnly').length - 1 !== 2) found.push('testOnly is used somewhere else');
  if (code.split(KEYSTORE).length - 1 !== 1) found.push('the keystore is used somewhere else');
  return found;
}

const gradle = readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');

test('the release build does not use the test key', () => {
  assert.deepEqual(problems(gradle), []);
});

test('the check finds a release build with the test key', () => {
  assert.ok(problems(gradle.replace('minifyEnabled true', 'minifyEnabled true\n signingConfig signingConfigs.testOnly')).length > 0);
  assert.ok(problems(gradle.replace('minifyEnabled true', 'minifyEnabled true\n initWith debug')).length > 0);
  assert.ok(problems(`${gradle}\nandroid.buildTypes.release.signingConfig = android.signingConfigs.testOnly`).length > 0);
});

test('the test keystore is the only key in the repo', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n');
  assert.deepEqual(files.filter((file) => /\.(jks|keystore|p12|pfx|pem|key|mobileprovision)$/i.test(file)), [`android/app/${KEYSTORE}`]);
});
