import { useSyncExternalStore } from 'react';
import items from 'virtual:content-review';
import { itemKey, type ContentItem, type ItemState } from '../../core/content/approval';
import { reviewState, type Answer, type ReviewState } from '../../core/content/review';
import { createDeviceAdapter } from '../../platform/settings/deviceAdapter';
import { ReviewAnswers, type AnswersState } from './reviewAnswers';

let answers: ReviewAnswers;

/** Before the first screen. Answers that cannot be read must not stop the app. */
export async function loadReview(): Promise<void> {
  answers = new ReviewAnswers(await createDeviceAdapter());
  await readAnswers();
}

/** Also for "Try again". When it fails, the state stays `unread`. */
async function readAnswers(): Promise<void> {
  await answers.load().catch((error: unknown) => console.error(error));
}

export interface ReviewedItem extends ItemState {
  answer: Answer | undefined;
  review: ReviewState;
}

interface ReviewAccess {
  items: ReviewedItem[];
  /** While it is `unread`, the answers of the items are not known and `save` fails. */
  state: AnswersState;
  save: (answer: Answer) => Promise<void>;
  retry: () => Promise<void>;
}

/** Every item with its state, and a function that saves an answer. */
export function useReview(): ReviewAccess {
  const current = useSyncExternalStore(answers.subscribe, () => answers.current);
  const state = useSyncExternalStore(answers.subscribe, () => answers.state);
  const reviewed = items.map((item) => ({ ...item, answer: current[item.key], review: reviewState(item, current[item.key]) }));
  return { items: reviewed, state, save: (answer) => answers.save(answer), retry: readAnswers };
}

/** The item whose texts are on the screen: in the test language, these are the English ones. */
export function findItem(kind: ContentItem['kind'], id: string, language: string): ItemState | undefined {
  const find = (code: string) => items.find((item) => item.key === itemKey(kind, id, code));
  return find(language) ?? find('en');
}
