// 표기 규칙(명세 6.3): 금액·날짜·연락처 포맷터
import { format, isSameYear } from 'date-fns';
import { ko } from 'date-fns/locale';

const numberFormatter = new Intl.NumberFormat('ko-KR');

/** 1234000 → "1,234,000" */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** 1234000 → "1,234,000원" */
export function formatMoney(value: number): string {
  return `${formatNumber(value)}원`;
}

/** 12345678 → "약 1,234만원" (만원 미만 버림, 요약 총액 옆에만 사용) */
export function formatManwon(value: number): string {
  return `약 ${formatNumber(Math.floor(value / 10_000))}만원`;
}

/** 금액 입력 문자열 → 정수(숫자 외 문자 제거). 비어 있거나 안전 정수가 아니면 null (10장) */
export function parseAmount(input: string): number | null {
  const digits = input.replace(/\D/g, '');
  if (digits === '') return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

/** 날짜 표기: 올해면 "3/8(월)", 아니면 "2028/3/8(수)" */
export function formatShortDate(date: Date, today: Date = new Date()): string {
  return isSameYear(date, today)
    ? format(date, 'M/d(EEEEE)', { locale: ko })
    : format(date, 'yyyy/M/d(EEEEE)', { locale: ko });
}

/** 기간 표기: "3/8(월) ~ 4/15(목)" */
export function formatDateRange(start: Date, end: Date, today: Date = new Date()): string {
  return `${formatShortDate(start, today)} ~ ${formatShortDate(end, today)}`;
}

/**
 * 연락처 자동 하이픈(입력 중에도 단계적으로 적용).
 * 010-1234-5678 · 02-1234-5678 · 02-123-4567 · 031-123-4567 · 1588-1234
 */
export function formatPhone(input: string): string {
  const d = input.replace(/\D/g, '').slice(0, 11);
  if (d === '') return '';

  // 대표번호(15xx·16xx 등 1로 시작하는 8자리)
  if (d.startsWith('1')) {
    const s = d.slice(0, 8);
    return s.length <= 4 ? s : `${s.slice(0, 4)}-${s.slice(4)}`;
  }

  // 서울 지역번호 02
  if (d.startsWith('02')) {
    const s = d.slice(0, 10);
    if (s.length <= 2) return s;
    if (s.length <= 5) return `02-${s.slice(2)}`;
    if (s.length <= 9) return `02-${s.slice(2, 5)}-${s.slice(5)}`;
    return `02-${s.slice(2, 6)}-${s.slice(6)}`;
  }

  // 그 밖의 0으로 시작하는 번호(휴대폰 010, 지역번호 031 등): 앞 3자리
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length <= 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

/** 전화 링크: "010-1234-5678" → "tel:01012345678" */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/\D/g, '')}`;
}

/** 상대 시간: "12초 전", "3분 전", "2시간 전" */
export function relativeTime(from: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - from) / 1000));
  if (sec < 60) return `${sec}초 전`;
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  return `${Math.floor(sec / 3600)}시간 전`;
}
