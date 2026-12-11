import { useLayoutEffect, useMemo, useRef } from 'react';

import { useIsDesktop } from '@/hooks/useMediaQuery';
import { WEEKDAY_LABELS, addDays, diffDays, parseDate, toDateString, today as todayFn, type DateString } from '@/lib/dates';
import { formatDateRange } from '@/lib/format';
import { cn } from '@/lib/utils';

export type GanttRow = {
  id: string;
  name: string;
  start: DateString;
  end: DateString;
  /** 확정 일정은 진한 막대, 표준·일부 추정은 빗금 막대 */
  kind: 'confirmed' | 'default';
};

type MiniGanttProps = {
  rows: GanttRow[];
  nonWorkingWeekdays: readonly number[];
  holidays: readonly DateString[];
  onBarClick?: (id: string) => void;
  /** 테스트용 오늘 */
  today?: Date;
  className?: string;
};

/**
 * 미니 간트(5.4): 외부 차트 라이브러리 없이 .gantt* 클래스(6.4)로 그린다.
 * 하루 폭 16px(1024px 이상 24px), 작업 불가일 음영, 오늘 선. 가로 스크롤 초기 위치는 오늘(착공 전이면 착공일).
 */
export function MiniGantt({
  rows,
  nonWorkingWeekdays,
  holidays,
  onBarClick,
  today,
  className,
}: MiniGanttProps) {
  const isDesktop = useIsDesktop();
  const dayWidth = isDesktop ? 24 : 16;
  const scrollRef = useRef<HTMLDivElement>(null);
  const now = today ?? todayFn();

  const layout = useMemo(() => {
    const parsed = rows
      .map((r) => ({ ...r, s: parseDate(r.start), e: parseDate(r.end) }))
      .filter((r): r is typeof r & { s: Date; e: Date } => r.s !== null && r.e !== null);
    if (parsed.length === 0) return null;
    const rangeStart = parsed.reduce((m, r) => (r.s < m ? r.s : m), parsed[0].s);
    const rangeEnd = parsed.reduce((m, r) => (r.e > m ? r.e : m), parsed[0].e);
    const days = diffDays(rangeStart, rangeEnd) + 1;

    const off = new Set(nonWorkingWeekdays);
    const hol = new Set(holidays);
    const offdays: number[] = [];
    const ticks: { index: number; label: string }[] = [];
    for (let i = 0; i < days; i += 1) {
      const d = addDays(rangeStart, i);
      if (off.has(d.getDay()) || hol.has(toDateString(d))) offdays.push(i);
      // 첫날과 매주 월요일에 날짜 눈금
      if (i === 0 || d.getDay() === 1) ticks.push({ index: i, label: `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAY_LABELS[d.getDay()]})` });
    }
    // 눈금 글자(요일 포함)가 겹치지 않게 4일 미만 간격의 눈금은 뺀다(첫 눈금 우선)
    const visibleTicks = ticks.filter((t, i) => i === 0 || t.index - ticks[0].index >= 4);

    return {
      rangeStart,
      days,
      offdays,
      ticks: visibleTicks,
      bars: parsed.map((r) => ({
        ...r,
        left: diffDays(rangeStart, r.s) * dayWidth,
        width: (diffDays(r.s, r.e) + 1) * dayWidth,
      })),
    };
  }, [rows, nonWorkingWeekdays, holidays, dayWidth]);

  const todayIndex = layout ? diffDays(layout.rangeStart, now) : -1;

  // 초기 가로 스크롤: 오늘(범위 안일 때), 아니면 착공일(맨 앞)
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !layout) return;
    el.scrollLeft = todayIndex > 0 && todayIndex < layout.days ? Math.max(0, (todayIndex - 2) * dayWidth) : 0;
  }, [layout, todayIndex, dayWidth]);

  if (!layout) return null;
  const width = layout.days * dayWidth;

  return (
    <div className={cn('gantt', className)}>
      <div className="gantt-labels" aria-hidden>
        {layout.bars.map((b) => (
          <div key={b.id} className="gantt-label">
            {b.name}
          </div>
        ))}
      </div>
      <div ref={scrollRef} className="gantt-scroll">
        <div className="gantt-canvas" style={{ width }}>
          <div className="gantt-head" aria-hidden>
            {layout.ticks.map((t) => (
              <span key={t.index} className="gantt-tick" style={{ left: t.index * dayWidth }}>
                {t.label}
              </span>
            ))}
          </div>
          {layout.offdays.map((i) => (
            <div
              key={i}
              className="gantt-offday"
              style={{ left: i * dayWidth, width: dayWidth }}
              aria-hidden
            />
          ))}
          {todayIndex >= 0 && todayIndex < layout.days && (
            <div
              className="gantt-today"
              style={{ left: todayIndex * dayWidth + dayWidth / 2 - 1 }}
              aria-hidden
              title="오늘"
            />
          )}
          {layout.bars.map((b) => {
            const label = `${b.name} ${formatDateRange(b.s, b.e, now)}${b.kind === 'default' ? ' (표준)' : ''}`;
            return (
              <div key={b.id} className="gantt-row">
                {onBarClick ? (
                  <button
                    type="button"
                    className={cn(
                      'gantt-bar press hover:brightness-110',
                      b.kind === 'confirmed' ? 'gantt-bar-confirmed' : 'gantt-bar-default',
                    )}
                    style={{ left: b.left, width: b.width }}
                    aria-label={label}
                    title={label}
                    onClick={() => onBarClick(b.id)}
                  />
                ) : (
                  <div
                    role="img"
                    className={cn(
                      'gantt-bar',
                      b.kind === 'confirmed' ? 'gantt-bar-confirmed' : 'gantt-bar-default',
                    )}
                    style={{ left: b.left, width: b.width }}
                    aria-label={label}
                    title={label}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
