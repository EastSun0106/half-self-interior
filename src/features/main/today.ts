// 오늘 할 일 카드 모델: 착공 전 · 작업일 · 쉬는 날 · 공사 끝(카드 숨김)
import type { ProcessView } from '@/features/main/summary';
import type { WorkCalendar } from '@/features/timeline/workCalendar';
import { addDays, diffDays, parseDate, toDateString } from '@/lib/dates';

export type TodayItem = {
  view: ProcessView;
  /** 몇 번째 작업일(쉬는 날 제외) */
  dayNo: number;
};

export type UpcomingItem = { view: ProcessView; start: Date; dDay: number };

export type TodayModel =
  | { mode: 'before'; dDay: number; first: ProcessView; unselected: number }
  | {
      mode: 'during';
      /** 작업일이면 true, 쉬는 날(작업 불가 요일·공휴일·지정일)이면 false */
      working: boolean;
      /** 공사 며칠째(달력일, 착공일 = 1일째) */
      dayOfWork: number;
      active: TodayItem[];
      /** 이번 주(일요일까지) 새로 시작하는 공정, 최대 3개. 없으면 다음 시작 공정 1개 */
      upcoming: UpcomingItem[];
      upcomingThisWeek: boolean;
    }
  | { mode: 'after' };

export function buildToday(views: readonly ProcessView[], calendar: WorkCalendar, now: Date): TodayModel | null {
  if (views.length === 0) return null;
  const today = parseDate(toDateString(now))!;
  const ranges = views.map((v) => ({ v, s: parseDate(v.schedule.start)!, e: parseDate(v.schedule.end)! }));
  const first = ranges.reduce((m, r) => (r.s < m.s ? r : m), ranges[0]);
  const lastEnd = ranges.reduce((m, r) => (r.e > m ? r.e : m), ranges[0].e);

  if (today < first.s) {
    return {
      mode: 'before',
      dDay: diffDays(today, first.s),
      first: first.v,
      unselected: views.filter((v) => v.status !== 'selected').length,
    };
  }
  if (today > lastEnd) return { mode: 'after' };

  const working = calendar.isWorkingDay(today);
  const active = working
    ? ranges
        .filter((r) => r.s <= today && today <= r.e)
        .sort((a, b) => a.s.getTime() - b.s.getTime())
        .map((r) => ({ view: r.v, dayNo: calendar.countWorkingDays(r.s, today) }))
    : [];

  const later = ranges
    .filter((r) => r.s > today)
    .sort((a, b) => a.s.getTime() - b.s.getTime())
    .map((r) => ({ view: r.v, start: r.s, dDay: diffDays(today, r.s) }));
  // 이번 주 = 오늘부터 이번 일요일까지
  const sunday = addDays(today, (7 - today.getDay()) % 7);
  const thisWeek = later.filter((u) => u.start <= sunday).slice(0, 3);

  return {
    mode: 'during',
    working,
    dayOfWork: diffDays(first.s, today) + 1,
    active,
    upcoming: thisWeek.length ? thisWeek : later.slice(0, 1),
    upcomingThisWeek: thisWeek.length > 0,
  };
}
