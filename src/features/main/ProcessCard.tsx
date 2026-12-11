import { CalendarDays, ChevronRight, Plus, TriangleAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { useAccess } from '@/features/access/accessContext';

import { CallButton } from '@/components/app/CallButton';
import { Card } from '@/components/app/Card';
import { ScheduleTag } from '@/components/app/ScheduleTag';
import { ProgressTag } from '@/components/app/ProgressTag';
import { StatusBadge } from '@/components/app/StatusBadge';
import { VatTag } from '@/components/app/VatTag';
import { Button } from '@/components/ui/button';
import type { ProcessView } from '@/features/main/summary';
import type { ScheduleWarning } from '@/features/timeline/warnings';
import { parseDate } from '@/lib/dates';
import { formatDateRange, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

type ProcessCardProps = {
  view: ProcessView;
  /** 이 공정의 일정 경고(숨긴 것 제외) */
  warnings?: readonly ScheduleWarning[];
  onHideWarning?: (id: string) => void;
};

/**
 * 공정 카드(5.4): 제목 줄(공정명 + 상태 배지) → 본문(업체·연락처·일정) → 금액 줄.
 * 카드 전체가 공정 상세 링크(제목 링크를 카드 전체로 늘림). 전화·견적 등록 버튼은 위에 떠서 따로 눌린다.
 */
export function ProcessCard({ view, warnings, onHideWarning }: ProcessCardProps) {
  const navigate = useNavigate();
  const { canEdit } = useAccess();
  const { process, status, quoteCount, selected, amounts, schedule } = view;
  const start = parseDate(schedule.start)!;
  const end = parseDate(schedule.end)!;
  const detailPath = `/process/${process.id}`;

  return (
    <Card
      id={`process-card-${process.id}`}
      className="lift relative scroll-mt-20 hover:bg-accent/30"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-[17px] font-semibold">
          <Link
            to={detailPath}
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {process.name}
          </Link>
        </h3>
        <div className="flex shrink-0 items-center gap-1.5">
          <ProgressTag status={process.status} />
          <StatusBadge status={status} quoteCount={quoteCount} />
        </div>
      </div>

      <div className="mt-2 space-y-1 text-[14px]">
        {selected ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {selected.company_name}
                {selected.worker_name && (
                  <span className="text-muted-foreground"> · {selected.worker_name}</span>
                )}
              </p>
              {selected.phone && <p className="money text-muted-foreground">{selected.phone}</p>}
            </div>
            {selected.phone && <CallButton phone={selected.phone} name={selected.company_name} />}
          </div>
        ) : (
          status === 'pending' && <p className="text-muted-foreground">업체 미선정</p>
        )}
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="money">
            {formatDateRange(start, end)} · {schedule.workDays}일
          </span>
          <ScheduleTag kind={schedule.kind} />
        </p>
        {warnings?.map((w) => (
          <div
            key={w.id}
            role="note"
            className={cn(
              'flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px]',
              w.kind === 'order' ? 'bg-destructive/10 text-destructive' : 'bg-warning text-warning-foreground',
            )}
          >
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">{w.message}</span>
            {onHideWarning && (
              <button
                type="button"
                className="relative z-10 -my-1 shrink-0 rounded px-1.5 py-1 text-[12px] font-semibold underline-offset-2 hover:underline"
                onClick={() => onHideWarning(w.id)}
                aria-label={`경고 숨기기: ${w.message}`}
              >
                숨기기
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 border-t pt-3">
        {status === 'none' && !canEdit && (
          <p className="text-[14px] text-muted-foreground">아직 등록한 견적이 없어요</p>
        )}
        {status === 'none' && canEdit && (
          <Button
            variant="outline"
            className="relative z-10 w-full"
            onClick={() => navigate(`${detailPath}/quotes/new`)}
          >
            <Plus className="size-4" aria-hidden />
            견적 등록
          </Button>
        )}
        {status === 'pending' && (
          <div className="flex items-center justify-between text-[14px] text-muted-foreground">
            {canEdit ? '견적을 골라 주세요' : '업체 견적 보기'}
            <ChevronRight className="size-5" aria-hidden />
          </div>
        )}
        {status === 'selected' && amounts && (
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="money text-[17px] font-bold">{formatMoney(amounts.total)}</span>
              {selected?.vat_excluded && (
                <p className="money text-[12px] text-muted-foreground">
                  공급가 {formatNumber(amounts.checkedSubtotal)} + 부가세 {formatNumber(amounts.vat)}
                </p>
              )}
            </div>
            {selected?.vat_excluded ? (
              <VatTag excluded />
            ) : (
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
