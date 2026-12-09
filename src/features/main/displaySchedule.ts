// 공정 카드의 표시 일정(5.4 일정 표시 규칙): 선택 견적 날짜 > 일부 추정 > 표준 일정
import type { ScheduleKind } from '@/components/app/ScheduleTag';
import type { WorkCalendar } from '@/features/timeline/workCalendar';
import { parseDate, toDateString, type DateString } from '@/lib/dates';

export type DisplaySchedule = {
  start: DateString;
  end: DateString;
  /** confirmed(확정, 태그 없음) · partial(일부 추정) · default(표준) */
  kind: ScheduleKind;
  /** 작업일 수 */
  workDays: number;
};

type ProcessLike = { default_start: DateString; default_end: DateString; duration_days: number };
type QuoteLike = { start_date: DateString | null; end_date: DateString | null } | null;

export function displaySchedule(
  process: ProcessLike,
  selected: QuoteLike,
  calendar: WorkCalendar,
): DisplaySchedule {
  const start = selected?.start_date ? parseDate(selected.start_date) : null;
  const end = selected?.end_date ? parseDate(selected.end_date) : null;

  // 착공·완공 둘 다 있음 → 그대로(확정)
  if (start && end) {
    return {
      start: toDateString(start),
      end: toDateString(end),
      kind: 'confirmed',
      workDays: Math.max(1, calendar.countWorkingDays(start, end)),
    };
  }
  // 하나만 있음 → 없는 쪽을 작업일과 달력으로 계산(일부 추정)
  if (start) {
    const s = calendar.firstWorkingDayFrom(start);
    return {
      start: toDateString(start),
      end: toDateString(calendar.endAfter(s, process.duration_days)),
      kind: 'partial',
      workDays: process.duration_days,
    };
  }
  if (end) {
    return {
      start: toDateString(calendar.startBefore(end, process.duration_days)),
      end: toDateString(end),
      kind: 'partial',
      workDays: process.duration_days,
    };
  }
  // 둘 다 없음, 미선정, 견적 0건 → 표준 일정
  return {
    start: process.default_start,
    end: process.default_end,
    kind: 'default',
    workDays: process.duration_days,
  };
}
