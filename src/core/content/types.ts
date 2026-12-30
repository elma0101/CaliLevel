/** Exercises and roadmaps. The facts have no language; the texts are apart, by language and id. */
import type { PathId } from '../session.ts';

export const EQUIPMENT = ['high-bar', 'low-bar', 'parallel-bars', 'box', 'band', 'floor'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const JOINTS = ['elbow', 'shoulder', 'wrist'] as const;
export type Joint = (typeof JOINTS)[number];

export const JOINT_LOADS = ['high', 'light'] as const;
export type JointLoad = (typeof JOINT_LOADS)[number];

export const EXERCISE_KINDS = ['reps', 'hold'] as const;

/** From, to: both included. */
export type Range = [number, number];

export interface Exercise {
  /** `LoggedSet.exerciseId` points here: never rename, reuse or remove it (ids.json). */
  id: string;
  kind: (typeof EXERCISE_KINDS)[number];
  /** Sets and reps count for each arm. */
  perSide: boolean;
  equipment: Equipment[];
  joints: Partial<Record<Joint, JointLoad>>;
  /** The exercise that the text names, when it is one of ours. */
  easierId: string | null;
  harderId: string | null;
  notOnConsecutiveDays: boolean;
}

/** What to do of one exercise. */
export interface Prescription {
  exerciseId: string;
  sets: number;
  /** For reps, else null. */
  reps: Range | null;
  /** For a hold, else null. */
  holdSeconds: Range | null;
  /** How long each lowering takes, when it matters. */
  loweringSeconds?: number;
}

/** The least that counts. */
export interface Standard {
  exerciseId: string;
  reps: number | null;
  holdSeconds: number | null;
  loweringSeconds?: number;
}

export interface RoadmapStep {
  id: string;
  exercises: Prescription[];
  standard: Standard[];
}

export interface Roadmap {
  id: string;
  path: PathId;
  /** The standard must be met on this many different days. */
  standardDays: number;
  restBetweenHardSetsSeconds: Range;
  /** These two belong to every session. */
  warmUp: Prescription[];
  jointWork: Prescription[];
  steps: RoadmapStep[];
}

export interface ExerciseTexts {
  name: string;
  /**
   * The name after a number, for each plural form of the language: "1 strict pull-up", "8 strict
   * pull-ups". An exercise needs it when a standard counts its reps.
   */
  counted?: Partial<Record<Intl.LDMLPluralRule, string>>;
  how: string;
  cues: string[];
  mistakes: string[];
  easier: string;
  harder: string;
  safety: string[];
}

export interface RoadmapTexts {
  name: string;
  summary: string;
  stepRule: string;
  setRule: string;
  painRule: string;
  steps: Record<string, { name: string; note: string | null }>;
}

export interface LanguageTexts {
  exercises: Record<string, ExerciseTexts>;
  roadmaps: Record<string, RoadmapTexts>;
}

export interface Content {
  exercises: Exercise[];
  roadmaps: Roadmap[];
  /** By language. */
  texts: Record<string, LanguageTexts>;
}

/** Every exercise that a roadmap mentions, once. */
export function exerciseIdsOf(roadmap: Roadmap): string[] {
  const steps = roadmap.steps.flatMap((step) => [...step.exercises, ...step.standard]);
  return [...new Set([...roadmap.warmUp, ...roadmap.jointWork, ...steps].map((item) => item.exerciseId))];
}

/**
 * The texts of one item in this language, or else in English, or else in any language that has
 * them: an item of a build always has a text in one of its languages.
 */
export function textsIn<T>(content: Content, language: string, pick: (texts: LanguageTexts) => T | undefined): T {
  for (const texts of [content.texts[language], content.texts.en, ...Object.values(content.texts)]) {
    const found = texts && pick(texts);
    if (found) return found;
  }
  throw new Error('An item of the content has no texts');
}
