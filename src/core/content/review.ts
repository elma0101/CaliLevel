/** The owner's review of the drafts: the answers, the file that is shared, and how it is applied. */
import { isoDateToDayNumber } from '../dates.ts';
import type { Approvals, ItemState } from './approval.ts';

export type Decision = 'approve' | 'change';

export interface Answer {
  /** As in approvals.json: `exercise/strict-pull-up/en`. */
  item: string;
  /** Of the facts and texts that the owner saw. */
  fingerprint: string;
  decision: Decision;
  /** What must change; null for an approval. */
  note: string | null;
}

export type ReviewState = 'not_reviewed' | 'approved' | 'needs_change' | 'changed';

/** The answer counts only for the texts that it was given on. */
export function reviewState(item: ItemState, answer: Answer | undefined): ReviewState {
  if (answer?.fingerprint === item.fingerprint) return answer.decision === 'approve' ? 'approved' : 'needs_change';
  if (item.state === 'approved') return 'approved';
  return answer || item.state === 'changed' ? 'changed' : 'not_reviewed';
}

export function isLeft(state: ReviewState): boolean {
  return state === 'not_reviewed' || state === 'changed';
}

/** Null when it is not a valid answer. */
export function parseAnswer(value: unknown): Answer | null {
  if (typeof value !== 'object' || value === null) return null;
  const { item, fingerprint, decision, note } = value as Record<string, unknown>;
  if (typeof item !== 'string' || typeof fingerprint !== 'string') return null;
  if (decision === 'approve' && note === null) return { item, fingerprint, decision, note };
  if (decision === 'change' && typeof note === 'string') return { item, fingerprint, decision, note };
  return null;
}

const REVIEW_APP = 'calisthenics-app';
const REVIEW_KIND = 'content-review';
const REVIEW_FORMAT = 1;

export interface Review {
  /** YYYY-MM-DD */
  on: string;
  answers: Answer[];
}

export function makeReviewFile({ on, answers }: Review): { name: string; text: string } {
  const content = { app: REVIEW_APP, kind: REVIEW_KIND, format: REVIEW_FORMAT, on, answers };
  return { name: `content-review-${on}.json`, text: JSON.stringify(content, null, 2) };
}

/** Null when it is not a review file, or when one answer is broken. */
export function parseReviewFile(text: string): Review | null {
  let file: Record<string, unknown> | null;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, '')) as Record<string, unknown> | null;
  } catch {
    return null; // not JSON
  }
  if (file?.app !== REVIEW_APP || file.kind !== REVIEW_KIND || file.format !== REVIEW_FORMAT) return null;
  if (typeof file.on !== 'string' || isoDateToDayNumber(file.on) === null || !Array.isArray(file.answers)) return null;
  const answers = (file.answers as unknown[]).map(parseAnswer);
  return answers.includes(null) ? null : { on: file.on, answers: answers as Answer[] };
}

export interface AppliedReview {
  approvals: Approvals;
  /** Keys of the items that are approved now. */
  approved: string[];
  /** Approved on the phone, but the item is not the same any more. */
  outdated: string[];
  /** There is no such item. */
  unknown: string[];
  /** What the owner asks for, also about older texts. */
  changes: (Answer & { outdated: boolean })[];
}

/** Never changes a text, and never removes an approval. */
export function applyReview({ on, answers }: Review, items: readonly ItemState[], approvals: Approvals): AppliedReview {
  const result: AppliedReview = { approvals: { ...approvals }, approved: [], outdated: [], unknown: [], changes: [] };
  for (const answer of answers) {
    const item = items.find(({ key }) => key === answer.item);
    const outdated = item?.fingerprint !== answer.fingerprint;
    if (!item) result.unknown.push(answer.item);
    if (answer.decision === 'change') result.changes.push({ ...answer, outdated });
    else if (item && outdated) result.outdated.push(answer.item);
    else if (item) {
      result.approvals[answer.item] = { fingerprint: answer.fingerprint, on };
      result.approved.push(answer.item);
    }
  }
  return result;
}
