import { useSyncExternalStore } from 'react';

/** CSS 미디어 쿼리 일치 여부를 구독한다 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** 데스크톱 레이아웃 기준(1024px 이상) */
export function useIsDesktop(): boolean {
  return useMediaQuery('(min-width: 1024px)');
}
