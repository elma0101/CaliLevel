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
