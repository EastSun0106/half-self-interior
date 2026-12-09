import { useState } from 'react';

import { Card } from '@/components/app/Card';
import { Button } from '@/components/ui/button';
import type { ProcessView } from '@/features/main/summary';
import { MiniGantt } from '@/features/timeline/MiniGantt';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { toDateString, today, type DateString } from '@/lib/dates';

const DEFAULT_ROWS = 6;

type TimelineCardProps = {
  views: ProcessView[];
  nonWorkingWeekdays: readonly number[];
  holidays: readonly DateString[];
  onBarClick: (processId: string) => void;
};

/** 공정표 카드(5.4 3번): 기본 6행(오늘 이후 끝나는 공정을 시작일 순으로), 펼치면 전체. 데스크톱은 기본 펼침 */
export function TimelineCard({ views, nonWorkingWeekdays, holidays, onBarClick }: TimelineCardProps) {
  const isDesktop = useIsDesktop();
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const showAll = expanded ?? isDesktop;

  const todayStr = toDateString(today());
  const upcoming = views.filter((v) => v.schedule.end >= todayStr);
  const collapsed = (upcoming.length > 0 ? upcoming : views.slice(-DEFAULT_ROWS)).slice(0, DEFAULT_ROWS);
  const visible = showAll ? views : collapsed;

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold">공정표</h2>
        <div className="flex items-center gap-3 text-[12px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="gantt-bar-confirmed inline-block h-2.5 w-4 rounded-sm" aria-hidden />
            확정
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="gantt-bar-default inline-block h-2.5 w-4 rounded-sm" aria-hidden />
            표준
          </span>
        </div>
      </div>
      <MiniGantt
        rows={visible.map((v) => ({
          id: v.process.id,
          name: v.process.name,
          start: v.schedule.start,
          end: v.schedule.end,
          kind: v.schedule.kind === 'confirmed' ? 'confirmed' : 'default',
        }))}
        nonWorkingWeekdays={nonWorkingWeekdays}
        holidays={holidays}
        onBarClick={onBarClick}
      />
      {views.length > collapsed.length && (
        <Button variant="outline" className="mt-3 w-full" onClick={() => setExpanded(!showAll)}>
          {showAll ? '접기' : `전체 ${views.length}개 공정 보기`}
        </Button>
      )}
    </Card>
  );
}
