/**
 * The test language: English made right to left, about 30 % longer, with every text in ⟦ ⟧.
 * A visible text without the marks was written directly in the code.
 */
export const TEST_LANGUAGE = { code: 'en-XB', dir: 'rtl' } as const;

const FILLER = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor ';

export function toTestText(text: string): string {
  // Variables such as {{version}} stay as they are and do not count in the length.
  const length = text.replace(/\{\{.*?\}\}/g, '').length;
  const extra = Math.max(1, Math.ceil(length * 0.3) - 1);
  const filler = FILLER.repeat(Math.ceil(extra / FILLER.length)).slice(0, extra).trimEnd();
  return `⟦${text} ${filler}⟧`;
}

/** The same tree of texts, in the test language. Lists stay lists, and `null` (no text) stays. */
export function toTestTexts<T extends object>(tree: T): T {
  const change = (value: unknown, key: string): unknown => {
    if (typeof value === 'string') return toTestText(value);
    if (value === null) return null;
    if (typeof value === 'object') return toTestTexts(value);
    throw new Error(`Text "${key}" is not a string`);
  };
  if (Array.isArray(tree)) return tree.map((value: unknown, n) => change(value, String(n))) as unknown as T;
  return Object.fromEntries(Object.entries(tree).map(([key, value]) => [key, change(value, key)])) as T;
}
