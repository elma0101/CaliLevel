/** The pages of this build, and what is on each of them. */
import type { ComponentType } from 'react';
import { exerciseIdsOf, type Content } from '../core/content/types';
import { TABS, type PagesByTab, type Tab } from '../core/routes';
import type { SessionStore } from '../core/sessionStore';

/** A page that brings its own content: only test builds have some. */
export interface OwnPageProps {
  id: string;
  covered: boolean;
  onBack: () => void;
  store: SessionStore;
  /** Opens a page over this one. */
  onOpen: (next: string) => void;
}

export type PageContent = { type: 'own'; Page: ComponentType<OwnPageProps> } | { type: 'roadmap'; id: string } | { type: 'exercise'; id: string };
export type Pages = Partial<Record<Tab, Map<string, PageContent>>>;

/** Pages over Profile. The items of the content have pages of their own over `items`, so that back leads there. */
export interface ExtraPages {
  own: Record<string, ComponentType<OwnPageProps>>;
  items: string;
}

/** A roadmap, and over it each of its exercises. */
function roadmapPages({ roadmaps }: Content, prefix = ''): [string, PageContent][] {
  return roadmaps.flatMap((roadmap): [string, PageContent][] => [
    [`${prefix}${roadmap.id}`, { type: 'roadmap', id: roadmap.id }],
    ...exerciseIdsOf(roadmap).map((id): [string, PageContent] => [`${prefix}${roadmap.id}/${id}`, { type: 'exercise', id }]),
  ]);
}

export function pagesOf(content: Content, extra: ExtraPages | null): Pages {
  const pages: Pages = { paths: new Map(roadmapPages(content)) };
  if (extra) {
    pages.profile = new Map<string, PageContent>([
      ...Object.entries(extra.own).map(([address, Page]): [string, PageContent] => [address, { type: 'own', Page }]),
      ...roadmapPages(content, `${extra.items}/roadmap/`),
      ...content.exercises.map(({ id }): [string, PageContent] => [`${extra.items}/exercise/${id}`, { type: 'exercise', id }]),
    ]);
  }
  return pages;
}

export function addressesOf(pages: Pages): PagesByTab {
  return Object.fromEntries(TABS.map((tab) => [tab, [...(pages[tab]?.keys() ?? [])]]));
}
