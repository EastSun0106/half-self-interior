import { useState } from 'react';
import { ArrowDownUp, Check } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ProcessCard } from '@/features/main/ProcessCard';
import { sortByAmountDesc, type ProcessView } from '@/features/main/summary';
import type { ScheduleWarning } from '@/features/timeline/warnings';

export type ProcessSort = 'amount' | 'schedule';
const SORT_KEY = 'iq.processSort';
const LABEL: Record<ProcessSort, string> = { amount: '금액순', schedule: '일정순' };

function readSort(): ProcessSort {
  try {
    return window.localStorage.getItem(SORT_KEY) === 'schedule' ? 'schedule' : 'amount';
  } catch {
    return 'amount';
  }
}

type Props = {
  /** 일정순(공정표와 같은 순서) */
  views: ProcessView[];
  warnings: ReadonlyMap<string, readonly ScheduleWarning[]>;
  onHideWarning: (id: string) => void;
};

/**
 * 공정 목록(B안 패널): 한 톤 어두운 패널 안에 제목 "공정 목록 N" · 업체 선정 진행 · 정렬(금액순/일정순)과
 * 공정 카드들을 묶어 위쪽 카드(오늘·요약·공정표)와 구분한다. 정렬은 이 기기에 기억한다.
 */
export function ProcessListSection({ views, warnings, onHideWarning }: Props) {
  const [sort, setSortState] = useState<ProcessSort>(readSort);
  const setSort = (s: ProcessSort) => {
    setSortState(s);
    try {
      window.localStorage.setItem(SORT_KEY, s);
    } catch {
      // 저장 못 하면 이번 화면에서만 적용
    }
  };
  const list = sort === 'amount' ? sortByAmountDesc(views) : views;
  const selected = views.filter((v) => v.status === 'selected').length;

  return (
    <section
      aria-label="공정 목록"
      className="mt-3 rounded-2xl bg-secondary p-2 pt-1 lg:col-start-1 lg:row-start-1 lg:mt-0 lg:p-3 lg:pt-2"
    >
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <h2 className="text-[17px] font-semibold">
          공정 목록 <span className="text-primary">{views.length}</span>
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-muted-foreground">
            선정 {selected}/{views.length}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="press inline-flex h-8 items-center gap-1 rounded-full border bg-card px-3 text-[13px] font-medium"
                aria-label={`정렬: ${LABEL[sort]}`}
              >
                <ArrowDownUp className="size-3.5 text-muted-foreground" aria-hidden />
                {LABEL[sort]}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(['amount', 'schedule'] as const).map((s) => (
                <DropdownMenuItem key={s} onSelect={() => setSort(s)}>
                  <Check className={sort === s ? 'opacity-100' : 'opacity-0'} aria-hidden />
                  {s === 'amount' ? '금액순 (선정 금액 높은 순)' : '일정순 (공정표 순서)'}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="space-y-2 lg:space-y-3" role="list" aria-label="공정 카드">
        {list.map((view) => (
          <div role="listitem" key={view.process.id}>
            <ProcessCard view={view} warnings={warnings.get(view.process.id)} onHideWarning={onHideWarning} />
          </div>
        ))}
      </div>
    </section>
  );
}
