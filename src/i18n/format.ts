/** A calendar date (YYYY-MM-DD) in the user's language. The time zone never moves it. */
export function formatDay(isoDate: string, language: string): string {
  return new Intl.DateTimeFormat(language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "Strict pull-up" → "strict pull-up", but "L-sit" stays: its first letter is not a word's. */
export function lowerFirst(text: string): string {
  return /^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/** "5–8", or "5" when both are equal. */
export function formatRange([from, to]: readonly [number, number], language: string): string {
  const format = new Intl.NumberFormat(language);
  return from === to ? format.format(from) : format.formatRange(from, to);
}

/** "20–30 seconds", "1 second". */
export function formatSeconds([from, to]: readonly [number, number], language: string): string {
  const format = new Intl.NumberFormat(language, { style: 'unit', unit: 'second', unitDisplay: 'long' });
  return from === to ? format.format(from) : format.formatRange(from, to);
}

/** "a, b, and c" */
export function formatList(items: readonly string[], language: string): string {
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(items);
}
