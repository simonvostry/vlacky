'use client';
import { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { isFilterCollection } from '@/lib/collection-filter-memory';

const changeKey = 'vlacky:collection-change';
export function refreshCollection(router: Pick<ReturnType<typeof useRouter>, 'refresh'>) {
  router.refresh();
  try {
    localStorage.setItem(changeKey, String(Date.now()));
  } catch {
    /* Storage is optional. */
  }
}

const positions = new Map<string, number>();
function isList(path: string) {
  return path === '/soupravy' || isFilterCollection(path);
}
function useListPosition(path: string) {
  useLayoutEffect(() => {
    if (!isList(path)) return;
    const save = (event: Event) => {
      const el = event.target;
      if (el === document) positions.set(path, window.scrollY);
      if (el instanceof HTMLElement && el.dataset.trainScroll)
        positions.set(path + '/' + el.dataset.trainScroll, el.scrollLeft);
    };
    const y = positions.get(path);
    const frame = requestAnimationFrame(() => {
      if (y !== undefined) window.scrollTo({ top: y, behavior: 'instant' });
      document.querySelectorAll<HTMLElement>('[data-train-scroll]').forEach((el) => {
        el.scrollLeft = positions.get(path + '/' + el.dataset.trainScroll) ?? 0;
      });
    });
    window.addEventListener('scroll', save, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', save, true);
    };
  }, [path]);
}

export function useOverviewNavigation(path: string) {
  useListPosition(path);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const deferred = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 200);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    // Recheck other devices on return. Never replace an open editor's data.
    const refresh = () => {
      if (!isList(path) || document.hidden) {
        deferred.current = true;
        return;
      }
      deferred.current = false;
      router.refresh();
    };
    const change = (e: StorageEvent) => {
      if (e.key === changeKey) refresh();
    };
    const visible = () => {
      if (!document.hidden) refresh();
    };
    if (deferred.current && isList(path)) refresh();
    window.addEventListener('storage', change);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('storage', change);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [router, path]);
  return ready;
}
