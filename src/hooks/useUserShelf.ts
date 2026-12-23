import { useCallback, useEffect, useState } from 'react';

const FAVORITES_KEY = 'wen-favorites-v1';
const RECENT_KEY = 'wen-recent-v1';
const MAX_RECENT = 10;
const SHELF_EVENT = 'wen-shelf-updated';

function readIds(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(SHELF_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function useUserShelf() {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readIds(FAVORITES_KEY));
  const [recentIds, setRecentIds] = useState<string[]>(() => readIds(RECENT_KEY));

  useEffect(() => {
    const sync = () => {
      setFavoriteIds(readIds(FAVORITES_KEY));
      setRecentIds(readIds(RECENT_KEY));
    };
    window.addEventListener(SHELF_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SHELF_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const isFavorite = useCallback(
    (villageId: string) => favoriteIds.includes(villageId),
    [favoriteIds]
  );

  const toggleFavorite = useCallback((villageId: string) => {
    const cur = readIds(FAVORITES_KEY);
    const next = cur.includes(villageId)
      ? cur.filter((id) => id !== villageId)
      : [villageId, ...cur];
    return writeIds(FAVORITES_KEY, next);
  }, []);

  const recordRecent = useCallback((villageId: string) => {
    if (!villageId) return;
    const cur = readIds(RECENT_KEY);
    if (cur[0] === villageId) return;
    const next = [villageId, ...cur.filter((id) => id !== villageId)].slice(0, MAX_RECENT);
    writeIds(RECENT_KEY, next);
  }, []);

  const clearRecent = useCallback(() => {
    writeIds(RECENT_KEY, []);
  }, []);

  return {
    favoriteIds,
    recentIds,
    isFavorite,
    toggleFavorite,
    recordRecent,
    clearRecent,
  };
}
