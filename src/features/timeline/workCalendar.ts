// 작업일 달력(9.4): 작업 불가 요일·작업 불가일을 뺀 날만 센다
import { addDays, toDateString } from '@/lib/dates';

export type WorkCalendar = {
  isWorkingDay: (d: Date) => boolean;
  /** d 이후(포함) 첫 작업일 */
  firstWorkingDayFrom: (d: Date) => Date;
  /** d 이전(포함) 마지막 작업일 */
  lastWorkingDayUntil: (d: Date) => Date;
  /** start를 1일째로 세어 days번째 작업일 */
  endAfter: (start: Date, days: number) => Date;
  /** end를 마지막 날로 거꾸로 세어 days번째 작업일 */
  startBefore: (end: Date, days: number) => Date;
  /** start~end(포함) 사이 작업일 수 */
  countWorkingDays: (start: Date, end: Date) => number;
};

const LIMIT = 366 * 3; // 작업 가능한 요일이 하루는 있으므로 반드시 끝나지만, 안전장치

export function createWorkCalendar(
  nonWorkingWeekdays: readonly number[],
  holidays: readonly string[],
): WorkCalendar {
  const off = new Set(nonWorkingWeekdays);
  const hol = new Set(holidays);
  const isWorkingDay = (d: Date) => !off.has(d.getDay()) && !hol.has(toDateString(d));

  const firstWorkingDayFrom = (d: Date) => {
    let cur = d;
    for (let i = 0; i < LIMIT && !isWorkingDay(cur); i += 1) cur = addDays(cur, 1);
    return cur;
  };
  const lastWorkingDayUntil = (d: Date) => {
    let cur = d;
    for (let i = 0; i < LIMIT && !isWorkingDay(cur); i += 1) cur = addDays(cur, -1);
    return cur;
  };
  const endAfter = (start: Date, days: number) => {
    let cur = firstWorkingDayFrom(start);
    for (let worked = 1; worked < days; worked += 1) cur = firstWorkingDayFrom(addDays(cur, 1));
    return cur;
  };
  const startBefore = (end: Date, days: number) => {
    let cur = lastWorkingDayUntil(end);
    for (let worked = 1; worked < days; worked += 1) cur = lastWorkingDayUntil(addDays(cur, -1));
    return cur;
  };
  const countWorkingDays = (start: Date, end: Date) => {
    let count = 0;
    for (let cur = start, i = 0; cur <= end && i < LIMIT; cur = addDays(cur, 1), i += 1) {
      if (isWorkingDay(cur)) count += 1;
    }
    return count;
  };

  return { isWorkingDay, firstWorkingDayFrom, lastWorkingDayUntil, endAfter, startBefore, countWorkingDays };
}
