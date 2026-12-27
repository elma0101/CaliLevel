export interface Language {
  /** BCP 47 tag, also used by Intl and by <html lang>. */
  code: string;
  dir: 'ltr' | 'rtl';
  /** The language's own name for itself, shown in the list of languages. */
  name: string;
}

export const ENGLISH = { code: 'en', dir: 'ltr' } as const;
