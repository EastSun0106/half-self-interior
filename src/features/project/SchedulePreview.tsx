import { useState } from 'react';

import { Card } from '@/components/app/Card';
import { Button } from '@/components/ui/button';
import { MiniGantt } from '@/features/timeline/MiniGantt';
import type { ScheduledProcess } from '@/features/timeline/schedule';
import { parseDate, type DateString } from '@/lib/dates';
import { formatDateRange } from '@/lib/format';

const PREVIEW_ROWS = 6;

type SchedulePreviewProps = {
  schedule: ScheduledProcess[];
  nonWorkingWeekdays: readonly number[];
  holidays: readonly DateString[];
};

/** 표준 일정 미리보기(5.3 6번): 기간 + 설명 + 미니 간트(처음 6개) + [전체 보기] */
export function SchedulePreview({ schedule, nonWorkingWeekdays, holidays }: SchedulePreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...schedule].sort((a, b) => a.start.localeCompare(b.start) || a.sortOrder - b.sortOrder);
  const first = parseDate(sorted[0].start)!;
  const last = parseDate(sorted.reduce((m, p) => (p.end > m ? p.end : m), sorted[0].end))!;
  const rows = (expanded ? sorted : sorted.slice(0, PREVIEW_ROWS)).map((p) => ({
    id: p.key,
    name: p.name,
    start: p.start,
    end: p.end,
    kind: 'default' as const,
  }));

  return (
    <Card aria-labelledby="schedule-preview-title">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="schedule-preview-title" className="text-[17px] font-semibold">
          표준 일정
        </h2>
        <span className="money text-[14px] font-semibold">{formatDateRange(first, last)}</span>
      </div>
      <p className="mt-1 mb-3 text-[13px] text-muted-foreground">
        일반적인 공정 순서와 기간으로 계산한 표준 일정이에요. 업체 견적에 날짜를 넣으면 그 날짜로 바뀌어요.
      </p>
      <MiniGantt rows={rows} nonWorkingWeekdays={nonWorkingWeekdays} holidays={holidays} />
      {sorted.length > PREVIEW_ROWS && (
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? '접기' : `전체 보기 (${sorted.length}개 공정)`}
        </Button>
      )}
    </Card>
  );
}
