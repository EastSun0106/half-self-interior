import { describe, expect, it } from 'vitest';

import type { ProcessView } from '@/features/main/summary';
import { createWorkCalendar } from '@/features/timeline/workCalendar';

import { buildToday } from './today';

const v = (id: string, start: string, end: string, workDays: number, selected = true) =>
  ({
    process: { id, name: id },
    status: selected ? 'selected' : 'none',
    schedule: { start, end, kind: 'confirmed', workDays },
  }) as unknown as ProcessView;

const cal = createWorkCalendar([0, 6], ['2026-12-25']);
const views = [
  v('철거', '2026-12-07', '2026-12-09', 3),
  v('설비', '2026-12-09', '2026-12-11', 3),
  v('샷시', '2026-12-11', '2026-12-14', 2, false),
  v('전기', '2026-12-14', '2026-12-15', 2),
  v('방통', '2026-12-16', '2026-12-16', 1),
  v('목공', '2026-12-21', '2026-12-28', 5),
];

describe('buildToday', () => {
  it('착공 전: D-day · 첫 공정 · 미선정 수', () => {
    const m = buildToday(views, cal, new Date(2026, 11, 1));
    expect(m).toMatchObject({ mode: 'before', dDay: 6, unselected: 1 });
    expect(m!.mode === 'before' && m!.first.process.id).toBe('철거');
  });

  it('작업일: 오늘 공정과 N일째, 이번 주 시작 공정', () => {
    const m = buildToday(views, cal, new Date(2026, 11, 11, 15));
    if (m?.mode !== 'during') throw new Error(String(m?.mode));
    expect(m.working).toBe(true);
    expect(m.dayOfWork).toBe(5);
    expect(m.active.map((a) => `${a.view.process.id}:${a.dayNo}`)).toEqual(['설비:3', '샷시:1']);
    // 금요일 → 이번 주(일요일까지) 새로 시작하는 공정 없음 → 다음 작업 1개
    expect(m.upcomingThisWeek).toBe(false);
    expect(m.upcoming.map((u) => `${u.view.process.id}:D-${u.dDay}`)).toEqual(['전기:D-3']);
  });

  it('쉬는 날(토요일): 진행 공정 없이 쉬는 날', () => {
    const m = buildToday(views, cal, new Date(2026, 11, 12));
    expect(m).toMatchObject({ mode: 'during', working: false, active: [] });
  });

  it('월요일: 이번 주 시작 공정 최대 3개', () => {
    const m = buildToday(views, cal, new Date(2026, 11, 14));
    if (m?.mode !== 'during') throw new Error();
    expect(m.upcomingThisWeek).toBe(true);
    expect(m.upcoming.map((u) => u.view.process.id)).toEqual(['방통']);
  });

  it('공사가 끝나면 after', () => {
    expect(buildToday(views, cal, new Date(2026, 11, 29))).toEqual({ mode: 'after' });
  });
});
