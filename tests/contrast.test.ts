/** Text contrast of the colours in tokens.css is at least 4.5:1, in light and dark. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './files';

const css = readFileSync(path.join(ROOT, 'src/ui/tokens.css'), 'utf8');
const [lightCss, darkCss] = css.split('@media (prefers-color-scheme: dark)') as [string, string];

function colours(text: string): Record<string, string> {
  return Object.fromEntries([...text.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})\b/g)].map((m) => [m[1]!, m[2]!]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const PAIRS = ['text', 'muted', 'accent'].flatMap((text) => [[text, 'page'], [text, 'surface']]);
PAIRS.push(['on-accent', 'accent'], ['on-danger', 'danger'], ['danger', 'surface']);

for (const [theme, text] of [['light', lightCss], ['dark', darkCss]] as const) {
  test(`${theme} theme`, () => {
    const palette = colours(text);
    for (const [front, back] of PAIRS as [string, string][]) {
      assert.ok(palette[front] && palette[back], `${front} or ${back} is missing`);
      const ratio = contrast(palette[front], palette[back]);
      assert.ok(ratio >= 4.5, `${front} on ${back}: ${ratio.toFixed(2)}`);
    }
  });
}
