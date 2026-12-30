import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { JOINTS, textsIn, type Content, type Exercise } from '../../core/content/types';
import { Row } from '../../ui/Row';

interface ExerciseContentProps {
  content: Content;
  exercise: Exercise;
  /** Opens an easier or harder exercise in place of this one; null when it has no page here. */
  linkTo: (id: string) => (() => void) | null;
}

/** What is on the page of an exercise. A part without anything in it is not shown. */
export function ExerciseContent({ content, exercise, linkTo }: ExerciseContentProps) {
  const { t, i18n } = useTranslation('paths');
  const texts = textsIn(content, i18n.language, (all) => all.exercises[exercise.id]);
  const joints = JOINTS.filter((joint) => exercise.joints[joint]);

  const version = (label: string, text: string, id: string | null) => {
    const open = id === null ? null : linkTo(id);
    if (open) return <Row label={label} value={text} onClick={open} />;
    return (
      <p className="flex flex-wrap justify-between gap-x-4">
        <span className="font-semibold">{label}</span>
        <span className="text-muted">{text}</span>
      </p>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {exercise.perSide && <p className="font-semibold">{t('exercise.eachArm')}</p>}
      {texts.safety.length > 0 && (
        <section data-part="safety" className="flex flex-col gap-1 rounded-card border-2 border-danger bg-surface p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-danger">
            <TriangleAlert aria-hidden="true" className="size-6 shrink-0" />
            {t('exercise.safety')}
          </h2>
          {texts.safety.map((line) => (
            <p key={line} className="font-semibold">
              {line}
            </p>
          ))}
        </section>
      )}
      <Part id="how" title={t('exercise.how')}>
        <p>{texts.how}</p>
      </Part>
      {texts.cues.length > 0 && (
        <Part id="cues" title={t('exercise.cues')}>
          <ul className="flex flex-col gap-3">
            {texts.cues.map((cue) => (
              <li key={cue} className="text-title font-bold">
                {cue}
              </li>
            ))}
          </ul>
        </Part>
      )}
      {texts.mistakes.length > 0 && (
        <Part id="mistakes" title={t('exercise.mistakes')}>
          <ul className="flex list-disc flex-col gap-1 ps-5">
            {texts.mistakes.map((mistake) => (
              <li key={mistake}>{mistake}</li>
            ))}
          </ul>
        </Part>
      )}
      {(texts.easier || texts.harder) && (
        <Part id="versions" title={t('exercise.versions')}>
          {texts.easier && version(t('exercise.easier'), texts.easier, exercise.easierId)}
          {texts.harder && version(t('exercise.harder'), texts.harder, exercise.harderId)}
        </Part>
      )}
      {exercise.equipment.length > 0 && (
        <Part id="equipment" title={t('exercise.equipment')}>
          <ul>
            {exercise.equipment.map((item) => (
              <li key={item}>{t(`equipment.${item}`)}</li>
            ))}
          </ul>
        </Part>
      )}
      {joints.length > 0 && (
        <Part id="joints" title={t('exercise.joints')}>
          <ul>
            {joints.map((joint) => (
              <li key={joint} className="flex flex-wrap justify-between gap-x-4">
                <span>{t(`joints.${joint}`)}</span>
                <span className="text-muted">{t(`loads.${exercise.joints[joint]!}`)}</span>
              </li>
            ))}
          </ul>
        </Part>
      )}
    </div>
  );
}

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section data-part={id} className="flex flex-col gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
