import { describe, expect, it } from 'vitest';

import {
  formatDateRange,
  formatManwon,
  formatMoney,
  formatPhone,
  formatShortDate,
  parseAmount,
  telHref,
} from './format';

describe('formatPhone (11장 테스트 벡터)', () => {
  it.each([
    ['01012345678', '010-1234-5678'],
    ['0212345678', '02-1234-5678'],
    ['021234567', '02-123-4567'],
    ['0311234567', '031-123-4567'],
    ['15881234', '1588-1234'],
  ])('%s → %s', (input, expected) => {
    expect(formatPhone(input)).toBe(expected);
  });

  it('이미 하이픈이 있어도 다시 포맷한다', () => {
    expect(formatPhone('010-1234-5678')).toBe('010-1234-5678');
  });

  it('입력 중간 단계도 단계적으로 하이픈을 넣는다', () => {
    expect(formatPhone('010')).toBe('010');
    expect(formatPhone('0101')).toBe('010-1');
    expect(formatPhone('0101234')).toBe('010-123-4');
  });

  it('전화 링크는 숫자만 남긴다', () => {
    expect(telHref('010-1234-5678')).toBe('tel:01012345678');
  });
});

describe('금액 표기 (6.3)', () => {
  it('원 단위 콤마', () => {
    expect(formatMoney(1234000)).toBe('1,234,000원');
    expect(formatMoney(0)).toBe('0원');
  });

  it('약 N만원은 만원 미만 버림', () => {
    expect(formatManwon(12_349_999)).toBe('약 1,234만원');
    expect(formatManwon(9_999)).toBe('약 0만원');
  });

  it('금액 입력 파싱: 숫자 외 문자 제거, 안전 정수만', () => {
    expect(parseAmount('3,000,000원')).toBe(3_000_000);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('99999999999999999')).toBeNull();
  });
});

describe('날짜 표기 (6.3)', () => {
  const today = new Date(2027, 0, 10);

  it('올해 날짜는 "M/d(요일)"', () => {
    expect(formatShortDate(new Date(2027, 2, 8), today)).toBe('3/8(월)');
  });

  it('다른 해 날짜는 연도를 붙인다', () => {
    expect(formatShortDate(new Date(2028, 2, 8), today)).toBe('2028/3/8(수)');
  });

  it('기간 표기', () => {
    expect(formatDateRange(new Date(2027, 2, 8), new Date(2027, 3, 15), today)).toBe('3/8(월) ~ 4/15(목)');
  });
});
