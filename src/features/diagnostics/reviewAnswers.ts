/** The answers of the owner on this phone, apart from the workouts and the settings. */
import { parseAnswer, type Answer } from '../../core/content/review';
import type { StorageAdapter } from '../../platform/settings/storageAdapter';

export const REVIEW_KEY = 'content_review_v1';
/** With a number behind it: a saved value that is not a list of answers. A copy is never replaced. */
export const COPY_KEY = `${REVIEW_KEY}_damaged`;

/**
 * - `unread`: the saved answers are not known, so nothing may be saved over them.
 * - `copied`: they were damaged. A copy is kept, and the list started empty.
 */
export type AnswersState = 'unread' | 'ready' | 'copied';

export type Answers = Readonly<Record<string, Answer>>;

export class ReviewAnswers {
  current: Answers = {};
  state: AnswersState = 'unread';
  private readonly listeners = new Set<() => void>();
  private last: Promise<void> = Promise.resolve();
  private loading: Promise<void> | null = null;

  constructor(private readonly adapter: StorageAdapter) {}

  /** Fails when the answers cannot be read; then it can be called again. Once they are read, it does nothing. */
  load(): Promise<void> {
    if (this.state !== 'unread') return Promise.resolve();
    this.loading ??= this.read().finally(() => (this.loading = null));
    return this.loading;
  }

  subscribe = (onChange: () => void): (() => void) => {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  };

  /** Resolves when it is saved, and fails when it is not. One after the other. */
  save(answer: Answer): Promise<void> {
    if (this.state === 'unread') return Promise.reject(new Error('The earlier answers are not read yet'));
    this.change({ ...this.current, [answer.item]: answer });
    const text = JSON.stringify(Object.values(this.current));
    const saving = this.last.then(() => this.adapter.set(REVIEW_KEY, text));
    this.last = saving.catch(() => undefined); // reported through `saving`
    return saving;
  }

  private async read(): Promise<void> {
    const text = (await this.adapter.get(REVIEW_KEY)) ?? '[]';
    const saved = parseList(text);
    if (!saved) await this.keepCopy(text);
    const answers = (saved ?? []).map(parseAnswer).filter((answer) => answer !== null);
    this.state = saved ? 'ready' : 'copied';
    this.change(Object.fromEntries(answers.map((answer) => [answer.item, answer])));
  }

  private async keepCopy(text: string): Promise<void> {
    for (let n = 1; ; n++) {
      const key = `${COPY_KEY}_${n}`;
      const kept = await this.adapter.get(key);
      if (kept === text) return;
      if (kept !== null) continue;
      await this.adapter.set(key, text);
      // The web version ignores write errors.
      if ((await this.adapter.get(key)) !== text) throw new Error('The damaged answers could not be copied');
      return;
    }
  }

  private change(answers: Answers): void {
    this.current = answers;
    for (const listener of this.listeners) listener();
  }
}

/** Null when it is not JSON, or not a list. */
function parseList(text: string): unknown[] | null {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
