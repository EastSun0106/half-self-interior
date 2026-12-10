import { describe, expect, it } from 'vitest';

import {
  effectiveHolidays,
  KOREAN_HOLIDAYS,
  publicHolidaysBetween,
} from '@/features/timeline/koreanHolidays';
import { computeSchedule } from '@/features/timeline/schedule';
import { parseDate } from '@/lib/dates';

describe('공휴일 자동 반영', () => {
  it('모든 날짜가 올바른 형식이고 일요일만 겹치는 날은 대체공휴일이 있다', () => {
    for (const d of Object.keys(KOREAN_HOLIDAYS)) expect(parseDate(d)).not.toBeNull();
    // 2027 설날(2/7 일) → 2/9 대체, 한글날(10/9 토) → 10/11 대체
    expect(KOREAN_HOLIDAYS['2027-02-09']).toBe('대체공휴일(설날)');
    expect(KOREAN_HOLIDAYS['2027-10-11']).toBe('대체공휴일(한글날)');
  });

  it('끄면 직접 넣은 날만, 켜면 공휴일을 합쳐 정렬·중복 제거', () => {
    expect(effectiveHolidays(['2027-03-10'], false)).toEqual(['2027-03-10']);
    const on = effectiveHolidays(['2027-03-01', '2027-03-10'], true);
    expect(on.filter((d) => d === '2027-03-01')).toHaveLength(1);
    expect(on).toContain('2027-02-09');
    expect([...on].sort()).toEqual(on);
  });

  it('기간 안의 공휴일 이름', () => {
    expect(publicHolidaysBetween('2027-09-13', '2027-09-17').map((h) => h.name)).toEqual([
      '추석 연휴',
      '추석',
      '추석 연휴',
    ]);
  });

  it('추석 연휴에 걸린 공정은 연휴만큼 뒤로 밀린다', () => {
    const base = {
      startDate: '2027-09-13',
      areaPyeong: 32,
      bathroomCount: 2,
      nonWorkingWeekdays: [0, 6],
      finishOrder: 'A' as const,
      selectedKeys: ['demolition' as const],
      customProcesses: [],
    };
    const off = computeSchedule({ ...base, holidays: [] });
    const on = computeSchedule({ ...base, holidays: effectiveHolidays([], true) });
    const d = (s: { key: string; end: string }[]) => s.find((p) => p.key === 'demolition')!.end;
    // 9/13(월) 시작 2일: 끄면 9/14, 켜면 9/14·15·16이 연휴라 9/13 다음 작업일은 9/17
    expect(d(off)).toBe('2027-09-14');
    expect(d(on)).toBe('2027-09-17');
  });
});
