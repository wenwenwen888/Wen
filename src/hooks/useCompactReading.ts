import { useSyncExternalStore } from 'react';

const query = '(max-width: 767px)';
function subscribe(notify: () => void) {
  const screen = window.matchMedia?.(query);
  if (!screen) return () => {};
  screen.addEventListener('change', notify);
  return () => screen.removeEventListener('change', notify);
}

export function useCompactReading() {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false, () => false);
}
