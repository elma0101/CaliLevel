import { useTranslation } from 'react-i18next';
import { textsIn, type Content } from '../core/content/types';
import { pageStack, siblingRoute, type PagesByTab, type Route } from '../core/routes';
import type { SessionStore } from '../core/sessionStore';
import { ExerciseContent } from '../features/paths/ExerciseContent';
import { RoadmapContent } from '../features/paths/RoadmapContent';
import { PushPage } from '../ui/PushPage';
import type { Diagnostics } from './App';
import type { PageContent, Pages } from './pages';
import { closePage, openRoute, replaceRoute } from './useRoute';

interface PageStackProps {
  route: Route;
  pages: Pages;
  addresses: PagesByTab;
  content: Content;
  store: SessionStore;
  diagnostics: Diagnostics | null;
}

/** The open page, over the pages under it. They stay, so they keep their scroll and their focus. */
export function PageStack({ route, pages, addresses, content, store, diagnostics }: PageStackProps) {
  const { i18n } = useTranslation();
  const stack = pageStack(route, addresses);

  const draw = (address: string, page: PageContent, covered: boolean) => {
    const here: Route = { tab: route.tab, page: address };
    const open = (next: string) => openRoute({ tab: route.tab, page: `${address}/${next}` });
    const shared = { id: address, covered, onBack: () => closePage(here, addresses) };
    if (page.type === 'own') return <page.Page {...shared} store={store} onOpen={open} />;

    const { type, id } = page;
    const { name } = textsIn(content, i18n.language, (all) => (type === 'roadmap' ? all.roadmaps[id] : all.exercises[id]));
    const footer = diagnostics?.reviewBar(type, id, i18n.language);
    return (
      <PushPage {...shared} title={name} footer={footer}>
        {type === 'roadmap' ? (
          <RoadmapContent content={content} roadmap={content.roadmaps.find((roadmap) => roadmap.id === id)!} onOpenExercise={open} />
        ) : (
          <ExerciseContent
            content={content}
            exercise={content.exercises.find((exercise) => exercise.id === id)!}
            linkTo={(other) => {
              const next = siblingRoute(here, other, addresses);
              return next && (() => replaceRoute(next));
            }}
          />
        )}
      </PushPage>
    );
  };

  // The key is the level: an exercise that replaces another one keeps the way back.
  return stack.map((address, level) => (
    <div key={level} data-level={level + 1} className="contents">
      {draw(address, pages[route.tab]!.get(address)!, level < stack.length - 1)}
    </div>
  ));
}
