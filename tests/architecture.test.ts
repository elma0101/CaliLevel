/** The three rules between the folders of src/, checked by reading the imports. */
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { readFiles, type SourceFile } from './files';

const NATIVE_OR_STORAGE = /^(@capacitor\/|@capacitor-community\/|idb(\/|$))/;

/** Static, dynamic, type-only and side-effect imports, and re-exports. */
function importsOf(text: string): string[] {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const patterns = [/\bfrom\s*['"]([^'"]+)['"]/g, /\bimport\s*\(\s*['"]([^'"]+)['"]/g, /\bimport\s*['"]([^'"]+)['"]/g];
  return patterns.flatMap((pattern) => [...code.matchAll(pattern)].map((match) => match[1]!));
}

/** `src/features/today`, `src/core`… for a relative import; null for a package. */
function targetPath(file: string, specifier: string): string | null {
  return specifier.startsWith('.') ? path.posix.join(path.posix.dirname(file), specifier) : null;
}

function problems(files: SourceFile[]): string[] {
  const found: string[] = [];
  for (const { path: file, text } of files) {
    const isTest = /\.test\.tsx?$/.test(file);
    for (const specifier of importsOf(text)) {
      const target = targetPath(file, specifier);
      const report = (rule: string) => found.push(`${file} imports ${specifier}: ${rule}`);

      if (file.startsWith('src/core/')) {
        const allowed = target ? target.startsWith('src/core/') : isTest && specifier.startsWith('node:');
        if (!allowed) report('core/ imports only core/');
      }
      if (NATIVE_OR_STORAGE.test(specifier) && !file.startsWith('src/platform/')) report('only platform/ may do this');

      const feature = /^src\/features\/([^/]+)/.exec(file)?.[1];
      const other = /^src\/features\/([^/]+)/.exec(target ?? '')?.[1];
      if (feature && other && feature !== other) report('a feature never imports another feature');
    }
  }
  return found;
}

test('src/ follows the import rules', () => {
  const files = readFiles('src', /\.tsx?$/);
  assert.ok(files.length > 20);
  assert.deepEqual(problems(files), []);
});

test('the memory store is only for tests: workouts are never kept only in memory', () => {
  const users = readFiles('src', /\.tsx?$/).filter(({ text }) => importsOf(text).some((name) => name.endsWith('/MemorySessionStore')));
  assert.deepEqual(users.map(({ path: file }) => file), ['src/platform/storage/sessionStores.test.ts']);
});

test('the plugin has one SQLiteConnection: a second one would close the database of the workouts', () => {
  const makers = readFiles('src', /\.tsx?$/).filter(({ text }) => /new SQLiteConnection\(/.test(text));
  assert.deepEqual(makers.map(({ path: file }) => file), ['src/platform/storage/sqliteConnections.ts']);
});

test('only src/content/index.ts imports the content files', () => {
  const users = readFiles('src', /\.tsx?$/).filter(({ path: file, text }) =>
    importsOf(text).some((name) => name.endsWith('.json') && targetPath(file, name)?.startsWith('src/content/')),
  );
  assert.deepEqual(users.map(({ path: file }) => file), ['src/content/index.ts']);
});

test('the check finds each kind of forbidden import', () => {
  const bad: SourceFile[] = [
    { path: 'src/core/a.ts', text: "import { useState } from 'react';" },
    { path: 'src/core/a.ts', text: "import type { X } from '../ui/x';" },
    { path: 'src/core/a.ts', text: "import fs from 'node:fs';" },
    { path: 'src/ui/a.ts', text: "const m = import('@capacitor/app');" },
    { path: 'src/app/a.ts', text: "import '@capacitor-community/sqlite';" },
    { path: 'src/features/today/a.ts', text: "export { openDB } from 'idb';" },
    { path: 'src/features/today/a.ts', text: "import { X } from '../paths/PathsScreen';" },
  ];
  for (const file of bad) assert.equal(problems([file]).length, 1, file.text);
  assert.deepEqual(problems([{ path: 'src/platform/a.ts', text: "import { App } from '@capacitor/app';" }]), []);
});
