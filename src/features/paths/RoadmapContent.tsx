import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { textsIn, type Content, type Prescription, type Roadmap } from '../../core/content/types';
import { Row } from '../../ui/Row';
import { prescriptionText, standardText, type Wording } from './wording';

interface RoadmapContentProps {
  content: Content;
  roadmap: Roadmap;
  onOpenExercise: (id: string) => void;
}

/** What is on the page of a roadmap. Nothing here says where the user is on it. */
export function RoadmapContent({ content, roadmap, onOpenExercise }: RoadmapContentProps) {
  const { t, i18n } = useTranslation('paths');
  const texts = textsIn(content, i18n.language, (all) => all.roadmaps[roadmap.id]);
  const wording: Wording = {
    t,
    language: i18n.language,
    exercise: (id) => content.exercises.find((exercise) => exercise.id === id)!,
    texts: (id) => textsIn(content, i18n.language, (all) => all.exercises[id]),
  };
  const exercises = (items: Prescription[]) => (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.exerciseId}>
          <Row label={wording.texts(item.exerciseId).name} value={prescriptionText(item, wording)} onClick={() => onOpenExercise(item.exerciseId)} />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-lg font-semibold">{texts.summary}</p>
        <p>{texts.stepRule}</p>
      </div>
      <ol className="flex flex-col gap-8">
        {roadmap.steps.map((step, n) => {
          const { name, note } = texts.steps[step.id]!;
          return (
            <li key={step.id} data-step={step.id} className="flex flex-col gap-2">
              <h2 className="text-lg font-bold">{t('roadmap.step', { number: n + 1, name })}</h2>
              <p>{t('roadmap.standard', { standard: standardText(step.standard, wording) })}</p>
              {note && <p className="text-muted">{note}</p>}
              {exercises(step.exercises)}
            </li>
          );
        })}
      </ol>
      {roadmap.warmUp.length > 0 && (
        <Part title={t('roadmap.warmUp')} intro={t('roadmap.everySession')}>
          {exercises(roadmap.warmUp)}
        </Part>
      )}
      {roadmap.jointWork.length > 0 && (
        <Part title={t('roadmap.jointWork')} intro={t('roadmap.everySession')}>
          {exercises(roadmap.jointWork)}
        </Part>
      )}
      <Part title={t('roadmap.rest')}>
        <p>{texts.setRule}</p>
      </Part>
      <Part title={t('roadmap.pain')}>
        <p>{texts.painRule}</p>
      </Part>
    </div>
  );
}

function Part({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      {intro && <p className="text-muted">{intro}</p>}
      {children}
    </section>
  );
}
