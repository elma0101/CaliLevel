import { useTranslation } from 'react-i18next';
import { textsIn, type Content } from '../../core/content/types';
import { PATH_IDS } from '../../core/session';
import { Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';

export function PathsScreen({ content, onOpenRoadmap }: { content: Content; onOpenRoadmap: (id: string) => void }) {
  const { t, i18n } = useTranslation('paths');
  return (
    <Screen title={t('title')}>
      <ul className="flex flex-col gap-3">
        {PATH_IDS.map((path) => {
          const roadmaps = content.roadmaps.filter((roadmap) => roadmap.path === path);
          return (
            <li key={path} className="rounded-card border border-line bg-surface p-4">
              <h2 className="text-lg font-semibold">{t(`${path}.name`)}</h2>
              <p className="text-muted">{t(`${path}.line`)}</p>
              {roadmaps.length > 0 && (
                <div className="mt-3 flex flex-col gap-2">
                  {roadmaps.map(({ id }) => (
                    <Row key={id} label={textsIn(content, i18n.language, (all) => all.roadmaps[id]).name} onClick={() => onOpenRoadmap(id)} />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
