// 날짜 유틸: DB·계산은 'YYYY-MM-DD' 문자열, 계산 내부는 로컬 자정 Date를 쓴다(시간대 영향 제거)
import { addDays as addDaysFns, differenceInCalendarDays, format, isValid } from 'date-fns';

export type DateString = string; // 'YYYY-MM-DD'

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'YYYY-MM-DD' → 로컬 자정 Date. 형식이 틀리거나 없는 날짜면 null */
export function parseDate(value: string): Date | null {
  const m = DATE_RE.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isValid(d) && d.getMonth() === Number(m[2]) - 1 ? d : null;
}

export function isDateString(value: string): boolean {
  return parseDate(value) !== null;
}

/** Date → 'YYYY-MM-DD' */
export function toDateString(date: Date): DateString {
  return format(date, 'yyyy-MM-dd');
}

export function addDays(date: Date, days: number): Date {
  return addDaysFns(date, days);
}

/** 달력일 차이(b - a) */
export function diffDays(a: Date, b: Date): number {
  return differenceInCalendarDays(b, a);
}

/** 오늘(로컬 자정) */
export function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** 요일 이름(0=일 … 6=토) */
export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;
