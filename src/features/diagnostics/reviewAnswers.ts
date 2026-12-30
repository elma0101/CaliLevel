/** The answers of the owner on this phone, apart from the workouts and the settings. */
import { parseAnswer, type Answer } from '../../core/content/review';
import type { StorageAdapter } from '../../platform/settings/storageAdapter';

export const REVIEW_KEY = 'content_review_v1';

export type Answers = Readonly<Record<string, Answer>>;

export class ReviewAnswers {
  current: Answers = {};
  private readonly listeners = new Set<() => void>();
  private last: Promise<void> = Promise.resolve();

  constructor(private readonly adapter: StorageAdapter) {}

  async load(): Promise<void> {
    const saved: unknown = JSON.parse((await this.adapter.get(REVIEW_KEY)) ?? '[]');
    const answers = Array.isArray(saved) ? saved.map(parseAnswer).filter((answer) => answer !== null) : [];
    this.change(Object.fromEntries(answers.map((answer) => [answer.item, answer])));
  }

  subscribe = (onChange: () => void): (() => void) => {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  };

  /** Resolves when it is saved, and fails when it is not. One after the other. */
  save(answer: Answer): Promise<void> {
    this.change({ ...this.current, [answer.item]: answer });
    const text = JSON.stringify(Object.values(this.current));
    const saving = this.last.then(() => this.adapter.set(REVIEW_KEY, text));
    this.last = saving.catch(() => undefined); // reported through `saving`
    return saving;
  }

  private change(answers: Answers): void {
    this.current = answers;
    for (const listener of this.listeners) listener();
  }
}
