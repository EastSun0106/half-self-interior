import { ChevronRight, TriangleAlert } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useIsDesktop } from '@/hooks/useMediaQuery';
import { WEEKDAY_LABELS, addDays, diffDays, parseDate, toDateString, today as todayFn, type DateString } from '@/lib/dates';
import { cn } from '@/lib/utils';

export type GanttRow = {
  id: string;
  name: string;
  start: DateString;
  end: DateString;
  /** 확정 일정은 진한 막대, 표준·일부 추정은 빗금 막대 */
  kind: 'confirmed' | 'default';
  /** 일정 경고: order(순서, 빨강) · overlap(겹침, 노랑). 순서 경고가 있으면 order */
  warn?: 'order' | 'overlap' | null;
  /** 말풍선에 보여 줄 경고 문구 */
  warnings?: readonly string[];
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

/** "12/11(금)" — 막대 일정 표기는 연도를 붙이지 않는다 */
const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAY_LABELS[d.getDay()]})`;
const rangeText = (s: Date, e: Date) => (diffDays(s, e) === 0 ? md(s) : `${md(s)} ~ ${md(e)}`);

/** 누른 막대의 일정 말풍선 위치(간트 영역 기준 px) */
type Tip = { id: string; cx: number; x: number; y: number; below: boolean };
const TIP_HALF = 100;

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
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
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

  // 말풍선: 바깥을 누르거나 Esc, 가로 스크롤 시 닫는다
  useEffect(() => {
    if (!tip) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest('.gantt-tip, .gantt-bar')) setTip(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setTip(null);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [tip]);

  if (!layout) return null;
  const tipBar = tip ? layout.bars.find((b) => b.id === tip.id) : undefined;

  const openTip = (id: string, el: HTMLElement) => {
    if (tip?.id === id) return setTip(null);
    const wrap = wrapRef.current;
    if (!wrap) return;
    const w = wrap.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - w.left;
    const below = r.top - w.top < 84;
    const x = Math.max(TIP_HALF, Math.min(cx, w.width - TIP_HALF));
    setTip({ id, cx, x, y: below ? r.bottom - w.top + 8 : r.top - w.top - 8, below });
  };
  const width = layout.days * dayWidth;

  return (
    <div ref={wrapRef} className={cn('gantt relative', className)}>
      <div className="gantt-labels" aria-hidden>
        {layout.bars.map((b) => (
          <div key={b.id} className="gantt-label">
            {b.name}
          </div>
        ))}
      </div>
      <div ref={scrollRef} className="gantt-scroll" onScroll={() => setTip(null)}>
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
            const label = `${b.name} ${rangeText(b.s, b.e)}${b.kind === 'default' ? ' (표준)' : ''}${b.warnings?.length ? ` · 경고 ${b.warnings.length}건` : ''}`;
            return (
              <div key={b.id} className="gantt-row">
                {onBarClick ? (
                  <button
                    type="button"
                    className={cn(
                      'gantt-bar press hover:brightness-110',
                      tip?.id === b.id && 'ring-2 ring-foreground ring-offset-1',
                      b.kind === 'confirmed' ? 'gantt-bar-confirmed' : 'gantt-bar-default',
                      b.warn && `gantt-bar-warn-${b.warn}`,
                    )}
                    style={{ left: b.left, width: b.width }}
                    aria-label={label}
                    title={label}
                    aria-expanded={tip?.id === b.id}
                    onClick={(e) => openTip(b.id, e.currentTarget)}
                  />
                ) : (
                  <div
                    role="img"
                    className={cn(
                      'gantt-bar',
                      b.kind === 'confirmed' ? 'gantt-bar-confirmed' : 'gantt-bar-default',
                      b.warn && `gantt-bar-warn-${b.warn}`,
                    )}
                    style={{ left: b.left, width: b.width }}
                    aria-label={label}
                    title={label}
                  />
                )}
                {b.warn && (
                  <TriangleAlert
                    className={cn('gantt-warn-icon', b.warn === 'order' ? 'text-destructive' : 'text-warning-foreground')}
                    style={{ left: b.left + b.width + 3 }}
                    aria-hidden
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      {tip && tipBar && onBarClick && (
        <div
          role="group"
          aria-label={`${tipBar.name} 일정`}
          className={cn('gantt-tip', tip.below && 'gantt-tip-below')}
          style={{ left: tip.x, top: tip.y, ['--arrow' as string]: `${tip.cx - tip.x}px` }}
        >
          <span className="gantt-tip-name">
            {tipBar.name} · {tipBar.kind === 'default' ? '표준 일정' : '확정 일정'}
          </span>
          <strong className="gantt-tip-date">{rangeText(tipBar.s, tipBar.e)}</strong>
          {tipBar.warnings?.map((w) => (
            <span key={w} className={cn('gantt-tip-warn', tipBar.warn === 'order' ? 'text-[#FCA5A5]' : 'text-[#FDE68A]')}>
              ⚠ {w}
            </span>
          ))}
          <button
            type="button"
            className="gantt-tip-go press"
            onClick={() => {
              onBarClick(tipBar.id);
              setTip(null);
            }}
          >
            공정 상세 보기
            <ChevronRight className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
