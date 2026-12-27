import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkoutSession } from '../../core/session';
import type { Cursor, SessionStore } from '../../core/sessionStore';

export const PAGE_SIZE = 30;

interface Loaded {
  sessions: WorkoutSession[];
  unreadable: number;
  next: Cursor | null;
}

/** The saved sessions, read again each time the tab opens. */
export function useHistory(store: SessionStore, active: boolean) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const shownRows = useRef(0);
  // Only the answer to the newest question counts.
  const question = useRef(0);

  const load = useCallback(
    async (previous: Loaded | null) => {
      const current = ++question.current;
      try {
        const page = previous?.next
          ? await store.list({ before: previous.next, limit: PAGE_SIZE })
          : // As many as were shown, so that the list keeps its scroll position.
            await store.list({ limit: Math.max(PAGE_SIZE, shownRows.current) });
        if (current !== question.current) return;
        const all: Loaded = {
          sessions: [...(previous?.sessions ?? []), ...page.sessions],
          unreadable: (previous?.unreadable ?? 0) + page.unreadable,
          next: page.next,
        };
        shownRows.current = all.sessions.length + all.unreadable;
        setLoaded(all);
        setFailed(false);
      } catch (error) {
        console.error(error);
        if (current === question.current) setFailed(true);
      }
    },
    [store],
  );

  useEffect(() => {
    if (active) void load(null);
  }, [active, load]);

  return { loaded, failed, reload: () => void load(null), showMore: () => void load(loaded) };
}
