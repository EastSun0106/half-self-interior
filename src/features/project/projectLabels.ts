// 견적서 정보 표시용 상수·함수
import { WEEKDAY_LABELS } from '@/lib/dates';

/** 요일 칩 순서: 월 → 일 */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const FINISH_ORDER_OPTIONS = [
  { value: 'A', label: '마루→도배→가구' },
  { value: 'B', label: '가구 먼저' },
] as const;

/** 작업 불가 요일 표시: [0,6] → "토·일" */
export function weekdaysLabel(days: readonly number[]): string {
  const label = WEEKDAY_ORDER.filter((d) => days.includes(d))
    .map((d) => WEEKDAY_LABELS[d])
    .join('·');
  return label || '없음';
}
