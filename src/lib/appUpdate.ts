/**
 * Web only: notices when a newer build has been published.
 *
 * Every web export names its bundles after their content hash
 * (/_expo/static/js/web/entry-<hash>.js). If any bundle the live index.html
 * asks for is not loaded in this page, a deploy happened since the app was
 * opened. No version file to maintain. (Screens add their own bundles while
 * you browse, so only missing bundles count, never extra ones.)
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

const BUNDLE = /\/_expo\/static\/js\/[^"'\s>]+\.js/g;
const MIN_GAP_MS = 60 * 1000;
const POLL_MS = 30 * 60 * 1000;

/** Bundle paths referenced by a page (empty outside a web export). */
export const bundlesIn = (html: string): string[] => [...new Set(html.match(BUNDLE) ?? [])].sort();

/** True when the published page needs a bundle this page does not have. */
export const isNewBuild = (published: string[], loaded: string[]) =>
  published.length > 0 && published.some((src) => !loaded.includes(src));

function loadedBundles(): string[] {
  if (typeof document === 'undefined') return [];
  return bundlesIn(
    [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src') ?? '').join(' '),
  );
}

async function publishedBundles(): Promise<string[]> {
  const res = await fetch(`/?v=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'cache-control': 'no-cache' },
  });
  if (!res.ok) return [];
  return bundlesIn(await res.text());
}

/** `available` turns true once a different build is live; `apply` reloads into it. */
export function useAppUpdate() {
  const [latest, setLatest] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const lastCheck = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!loadedBundles().length) return; // development server: nothing to compare

    const check = async () => {
      if (document.visibilityState === 'hidden' || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastCheck.current < MIN_GAP_MS) return;
      lastCheck.current = now;
      try {
        const live = await publishedBundles();
        if (isNewBuild(live, loadedBundles())) {
          setLatest(live.join('|'));
          // Let the service worker fetch its own new version too.
          navigator.serviceWorker
            ?.getRegistration()
            .then((r) => r?.update())
            .catch(() => undefined);
        }
      } catch {
        // offline or blocked: try again later
      }
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onVisible);
    const timer = setInterval(() => void check(), POLL_MS);
    const first = setTimeout(() => void check(), 15 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onVisible);
      clearInterval(timer);
      clearTimeout(first);
    };
  }, []);

  const apply = useCallback(() => window.location.reload(), []);
  const later = useCallback(() => setDismissed(latest), [latest]);

  return { available: !!latest && dismissed !== latest, apply, later };
}
