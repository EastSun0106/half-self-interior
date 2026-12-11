import { forwardRef } from 'react';

import { Card } from '@/components/app/Card';
import { Money } from '@/components/app/Money';
import type { MainSummary } from '@/features/main/summary';
import { parseDate } from '@/lib/dates';
import { formatShortDate, formatManwon, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

/** 요약 카드(5.4 2번): 총액 + 부가세 안내 + 업체 선정·예산·공사 기간·입주 여유 */
export const SummaryCard = forwardRef<HTMLDivElement, { summary: MainSummary }>(function SummaryCard(
  { summary },
  ref,
) {
  const start = summary.period ? parseDate(summary.period.start) : null;
  const end = summary.period ? parseDate(summary.period.end) : null;

  return (
    <Card ref={ref} aria-labelledby="summary-title">
      <p id="summary-title" className="text-[13px] text-muted-foreground">
        선택 공정 합계 (부가세 포함)
      </p>
      <div aria-live="polite" aria-atomic="true">
        <Money value={summary.total} size="xl" className="mt-0.5 block" />
        <p className="text-[13px] text-muted-foreground">{formatManwon(summary.total)}</p>
      </div>
      {summary.vatExcludedCount > 0 && (
        <p className="mt-2 rounded-md bg-info/40 px-3 py-2 text-[13px] text-info-foreground">
          부가세 별도 견적 {summary.vatExcludedCount}건에 부가세 {formatMoney(summary.vatAdded)}을 더했어요
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-[14px]">
        <div>
          <dt className="text-[12px] text-muted-foreground">업체 선정</dt>
          <dd className="money font-semibold">
            {summary.selectedCount} / {summary.processCount}
          </dd>
        </div>
        {summary.doneCount + summary.inProgressCount > 0 && (
          <div>
            <dt className="text-[12px] text-muted-foreground">공사 진행</dt>
            <dd className="money font-semibold">
              완료 {summary.doneCount} / {summary.processCount}
              {summary.inProgressCount > 0 && (
                <span className="font-normal text-muted-foreground">
                  {' '}
                  · 진행 중 {summary.inProgressCount}
                </span>
              )}
            </dd>
          </div>
        )}
        {summary.budgetLeft !== null && (
          <div>
            <dt className="text-[12px] text-muted-foreground">
              {summary.budgetLeft >= 0 ? '예산 잔여' : '예산 초과'}
            </dt>
            <dd
              className={cn(
                'money font-semibold',
                summary.budgetLeft >= 0 ? 'text-success-foreground' : 'text-destructive',
              )}
            >
              {formatMoney(Math.abs(summary.budgetLeft))}
            </dd>
          </div>
        )}
        {start && end && (
          <div>
            <dt className="text-[12px] text-muted-foreground">공사 기간</dt>
            <dd className="money font-semibold">
              {/* 종료일이 중간에서 끊기지 않게: 모자라면 "~ 종료일" 전체가 다음 줄로 */}
              <span className="inline-block whitespace-nowrap">{formatShortDate(start)}</span>{' '}
              <span className="inline-block whitespace-nowrap">~ {formatShortDate(end)}</span>
            </dd>
          </div>
        )}
        {summary.moveInSlack !== null && (
          <div>
            <dt className="text-[12px] text-muted-foreground">입주까지</dt>
            <dd
              className={cn(
                'money font-semibold',
                summary.moveInSlack >= 0 ? 'text-success-foreground' : 'text-destructive',
              )}
            >
              {summary.moveInSlack >= 0 ? `여유 ${summary.moveInSlack}일` : `초과 ${-summary.moveInSlack}일`}
            </dd>
          </div>
        )}
      </dl>
    </Card>
  );
});
