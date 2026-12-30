/** The files of a finished build, for the checks of what is in them. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export interface Bundle {
  files: string[];
  text: string;
}

export function readBundle(dir: string): Bundle {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(js|css|html|json|map)$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name));
  if (!files.some((file) => file.endsWith('.js'))) {
    console.error(`No JavaScript in ${dir}: build the app first.`);
    process.exit(1);
  }
  return { files, text: files.map((file) => readFileSync(file, 'utf8')).join('\n') };
}

/** Compilers may write quotes and special characters as escapes, also twice (JSON in a string). */
export function containsText(bundle: string, text: string): boolean {
  const escape = (value: string) => JSON.stringify(value).slice(1, -1);
  const unicode = (value: string) => value.replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  const forms = [text, escape(text), escape(escape(text)), text.replace(/'/g, "\\'"), text.replace(/`/g, '\\`')];
  if (forms.some((form) => bundle.includes(form))) return true;
  return /[^\x20-\x7e]/.test(text) && bundle.toLowerCase().includes(unicode(escape(text)).toLowerCase());
}
