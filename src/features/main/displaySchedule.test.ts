import { describe, expect, it } from 'vitest';

import { createWorkCalendar } from '@/features/timeline/workCalendar';

import { displaySchedule } from './displaySchedule';

const calendar = createWorkCalendar([0, 6], []);
const process = { default_start: '2027-04-08', default_end: '2027-04-09', duration_days: 2 };

describe('일정 표시 규칙 (5.4)', () => {
  it('착공·완공 둘 다 있음 → 확정, 태그 없음', () => {
    expect(displaySchedule(process, { start_date: '2027-04-12', end_date: '2027-04-14' }, calendar)).toEqual({
      start: '2027-04-12',
      end: '2027-04-14',
      kind: 'confirmed',
      workDays: 3,
    });
  });

  it('착공만 있음 → 완공을 작업일로 계산(주말 건너뜀), 일부 추정', () => {
    expect(displaySchedule(process, { start_date: '2027-04-09', end_date: null }, calendar)).toEqual({
      start: '2027-04-09',
      end: '2027-04-12',
      kind: 'partial',
      workDays: 2,
    });
  });

  it('완공만 있음 → 착공을 거꾸로 계산, 일부 추정', () => {
    expect(displaySchedule(process, { start_date: null, end_date: '2027-04-12' }, calendar)).toEqual({
      start: '2027-04-09',
      end: '2027-04-12',
      kind: 'partial',
      workDays: 2,
    });
  });

  it('날짜 없음·미선정 → 표준 일정', () => {
    const expected = { start: '2027-04-08', end: '2027-04-09', kind: 'default', workDays: 2 };
    expect(displaySchedule(process, { start_date: null, end_date: null }, calendar)).toEqual(expected);
    expect(displaySchedule(process, null, calendar)).toEqual(expected);
  });
});
