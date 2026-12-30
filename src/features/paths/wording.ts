/** Sets and standards in words, built from the numbers of the roadmap. */
import type { TFunction } from 'i18next';
import type { Exercise, ExerciseTexts, Prescription, Standard } from '../../core/content/types';
import { formatList, formatRange, formatSeconds } from '../../i18n/format';

export interface Wording {
  t: TFunction<'paths'>;
  language: string;
  exercise: (id: string) => Pick<Exercise, 'perSide'>;
  texts: (id: string) => Pick<ExerciseTexts, 'name' | 'counted'>;
}

function withDetails(what: string, { exerciseId, loweringSeconds }: Prescription | Standard, { t, language, exercise }: Wording): string {
  const lowered = loweringSeconds === undefined ? what : t('amount.lowered', { what, time: formatSeconds([loweringSeconds, loweringSeconds], language) });
  return exercise(exerciseId).perSide ? t('amount.eachArm', { what: lowered }) : lowered;
}

/** "4 sets of 5–8 reps", "3 sets of 20–30 seconds", "4 sets of 2–3 reps, each lowered for 5 seconds" */
export function prescriptionText(item: Prescription, wording: Wording): string {
  const { t, language } = wording;
  const amount = item.holdSeconds
    ? formatSeconds(item.holdSeconds, language)
    : // The plural follows the last number of the range.
      t('amount.reps', { count: item.reps![1], range: formatRange(item.reps!, language) });
  return withDetails(t('amount.sets', { count: item.sets, amount }), item, wording);
}

/** "8 strict pull-ups and 10 parallel-bar dips" */
export function standardText(standard: readonly Standard[], wording: Wording): string {
  const { t, language } = wording;
  const plural = new Intl.PluralRules(language);
  const parts = standard.map((item) => {
    const { name, counted } = wording.texts(item.exerciseId);
    const what =
      item.holdSeconds !== null
        ? t('amount.holdOf', { exercise: name, time: formatSeconds([item.holdSeconds, item.holdSeconds], language) })
        : t('amount.repsOf', { number: item.reps!, exercise: counted![plural.select(item.reps!)] });
    return withDetails(what, item, wording);
  });
  return formatList(parts, language);
}
