/** The texts to look for in a finished build. */
import type { Content } from '../../src/core/content/types.ts';
import { contentItems } from '../../src/core/content/approval.ts';

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(stringsIn) : [];
}

/** One word ("Base", "Swinging.") can be in the bundle for another reason, so it proves nothing. */
const isTelling = (text: string) => text.length >= 10 && /\s/.test(text);

/** By item, the telling texts of `all` that are nowhere in `included`. */
export function textsOutside(all: Content, included: Content): Map<string, string[]> {
  const inside = new Set(stringsIn(included.texts));
  const itemsInside = new Set(contentItems(included).filter((item) => item.texts !== undefined).map((item) => item.key));
  const result = new Map<string, string[]>();
  for (const item of contentItems(all)) {
    if (itemsInside.has(item.key)) continue;
    const texts = stringsIn(item.texts).filter((text) => isTelling(text) && !inside.has(text));
    if (texts.length === 0) throw new Error(`${item.key} has no text that this check can look for`);
    result.set(item.key, texts);
  }
  return result;
}
