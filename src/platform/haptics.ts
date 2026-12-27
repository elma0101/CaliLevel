/**
 * Light vibrations, native app only. Does nothing on the web and never throws: a phone that
 * cannot vibrate loses nothing.
 */
import { isNativeApp } from './platform';

type HapticsModule = typeof import('@capacitor/haptics');

let loading: Promise<HapticsModule | null> | null = null;

function load(): Promise<HapticsModule | null> | null {
  if (!isNativeApp()) return null;
  loading ??= import('@capacitor/haptics').catch(() => null);
  return loading;
}

function run(play: (m: HapticsModule) => Promise<unknown>): void {
  try {
    void load()
      ?.then((m) => (m ? play(m) : undefined))
      .catch(() => {});
  } catch {
    // never throws
  }
}

/** Tabs and switches. */
export function tapLight(): void {
  run((m) => m.Haptics.impact({ style: m.ImpactStyle.Light }));
}

/** Something finished well. */
export function success(): void {
  run((m) => m.Haptics.notification({ type: m.NotificationType.Success }));
}
