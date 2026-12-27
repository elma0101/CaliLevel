import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');

export interface SourceFile {
  /** Path from the root of the repo, with `/`. */
  path: string;
  text: string;
}

/** The files under `dir` whose name matches. */
export function readFiles(dir: string, name: RegExp): SourceFile[] {
  return readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && name.test(entry.name))
    .map((entry) => {
      const full = path.join(entry.parentPath, entry.name);
      return { path: path.relative(ROOT, full).split(path.sep).join('/'), text: readFileSync(full, 'utf8') };
    });
}
