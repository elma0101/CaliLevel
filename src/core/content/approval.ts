/**
 * What the owner has approved, and what a normal build may contain. An approval is bound to a
 * fingerprint of the facts and the texts: any change to them makes a draft again.
 */
import { exerciseIdsOf, type Content, type LanguageTexts } from './types.ts';

/** An exercise or a roadmap, in one language. */
export interface ContentItem {
  /** `exercise/strict-pull-up/en`, `roadmap/muscle-up/en`. */
  key: string;
  kind: 'exercise' | 'roadmap';
  id: string;
  language: string;
  facts: unknown;
  texts: unknown;
}

export interface Approval {
  fingerprint: string;
  /** YYYY-MM-DD */
  on: string;
}

/** approvals.json, by the key of the item. */
export type Approvals = Record<string, Approval>;

export type ApprovalState = 'approved' | 'changed' | 'never';

export interface ItemState {
  key: string;
  fingerprint: string;
  state: ApprovalState;
}

/** SHA-256 in hexadecimal. A parameter, because core/ uses no platform code. */
export type Hash = (text: string) => string;

export function itemKey(kind: ContentItem['kind'], id: string, language: string): string {
  return `${kind}/${id}/${language}`;
}

/** Everything that the owner reviews, one item at a time. */
export function contentItems({ exercises, roadmaps, texts }: Content): ContentItem[] {
  return Object.entries(texts).flatMap(([language, inLanguage]) => [
    ...roadmaps.map((facts) => ({ key: itemKey('roadmap', facts.id, language), kind: 'roadmap' as const, id: facts.id, language, facts, texts: inLanguage.roadmaps[facts.id] })),
    ...exercises.map((facts) => ({ key: itemKey('exercise', facts.id, language), kind: 'exercise' as const, id: facts.id, language, facts, texts: inLanguage.exercises[facts.id] })),
  ]);
}

/** JSON with sorted keys and no spaces: the order of the fields in a file does not matter. */
export function sortedJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );
}

export function fingerprint({ facts, texts }: Pick<ContentItem, 'facts' | 'texts'>, hash: Hash): string {
  return hash(sortedJson({ facts, texts }));
}

export function itemStates(content: Content, approvals: Approvals, hash: Hash): ItemState[] {
  return contentItems(content).map((item) => {
    const now = fingerprint(item, hash);
    const approval = Object.hasOwn(approvals, item.key) ? approvals[item.key] : undefined;
    return { key: item.key, fingerprint: now, state: !approval ? 'never' : approval.fingerprint === now ? 'approved' : 'changed' };
  });
}

/**
 * The content of a normal build. In each language, a roadmap is there only if it and all of its
 * exercises are approved in that language. Nothing else is there: no facts, no texts.
 */
export function approvedContent(content: Content, approvals: Approvals, hash: Hash): Content {
  const approved = new Set(itemStates(content, approvals, hash).filter((item) => item.state === 'approved').map((item) => item.key));
  const texts: Record<string, LanguageTexts> = {};
  const roadmapIds = new Set<string>();
  const exerciseIds = new Set<string>();
  for (const [language, inLanguage] of Object.entries(content.texts)) {
    const ready = content.roadmaps.filter(
      (roadmap) =>
        approved.has(itemKey('roadmap', roadmap.id, language)) && exerciseIdsOf(roadmap).every((id) => approved.has(itemKey('exercise', id, language))),
    );
    if (ready.length === 0) continue;
    const exercises = new Set(ready.flatMap(exerciseIdsOf));
    for (const { id } of ready) roadmapIds.add(id);
    for (const id of exercises) exerciseIds.add(id);
    texts[language] = {
      exercises: pick(inLanguage.exercises, exercises),
      roadmaps: pick(inLanguage.roadmaps, new Set(ready.map((roadmap) => roadmap.id))),
    };
  }
  // A link to an exercise that this build does not have is no link.
  const link = (id: string | null) => (id !== null && exerciseIds.has(id) ? id : null);
  return {
    exercises: content.exercises
      .filter((exercise) => exerciseIds.has(exercise.id))
      .map((exercise) => ({ ...exercise, easierId: link(exercise.easierId), harderId: link(exercise.harderId) })),
    roadmaps: content.roadmaps.filter((roadmap) => roadmapIds.has(roadmap.id)),
    texts,
  };
}

function pick<T>(all: Record<string, T>, ids: Set<string>): Record<string, T> {
  return Object.fromEntries(Object.entries(all).filter(([id]) => ids.has(id)));
}
