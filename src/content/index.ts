/**
 * The exercises and roadmaps of this build. The Vite plugin (scripts/content/plugin.ts) has checked
 * the files, and in a normal build it leaves only what the owner approved.
 */
import type { Content, LanguageTexts, Roadmap } from '../core/content/types';
import exercises from './exercises.json';
import muscleUp from './roadmaps/muscle-up.json';
import enExercises from './texts/en/exercises.json';
import enRoadmaps from './texts/en/roadmaps.json';

/** `null` when this build does not have the roadmap. */
const roadmaps: unknown[] = [muscleUp];

export const content: Content = {
  exercises: exercises as unknown as Content['exercises'],
  roadmaps: roadmaps.filter((roadmap) => roadmap !== null) as Roadmap[],
  texts: { en: { exercises: enExercises, roadmaps: enRoadmaps } },
};

/** Adds a language (used by diagnostics for the test language). */
export function addContentTexts(language: string, texts: LanguageTexts): void {
  content.texts[language] = texts;
}
