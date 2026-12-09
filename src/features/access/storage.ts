// 공유코드 로컬 저장소(4장). M2에서 최근 견적서·정규화를 확장한다.
export const ACTIVE_CODE_KEY = 'iq.activeCode';

export function getActiveCode(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_CODE_KEY);
  } catch {
    return null;
  }
}
