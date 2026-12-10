import { useQuery } from '@tanstack/react-query';
import { ArrowRight, History, RefreshCw } from 'lucide-react';

import { EmptyState } from '@/components/app/EmptyState';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccess } from '@/features/access/accessContext';
import { fetchChangeLogs, HISTORY_LIMIT } from '@/features/history/api';
import { historyQueryKey } from '@/features/history/useChangeLog';
import { cn } from '@/lib/utils';
import type { ChangeAction, ChangeLogRow } from '@/types/database';

type HistoryDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

const ACTION_STYLE: Record<ChangeAction, string> = {
  등록: 'bg-success text-success-foreground',
  수정: 'bg-info text-info-foreground',
  삭제: 'bg-destructive/10 text-destructive',
};

/** "2026.12.10 14:32" (기기 시간대) */
function formatLogTime(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function LogRow({ log }: { log: ChangeLogRow }) {
  const hasValues = log.old_value !== null || log.new_value !== null;
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="money">{formatLogTime(log.created_at)}</span>
        <span className="truncate font-medium text-foreground">{log.actor}</span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14px]">
        <span className={cn('tag shrink-0', ACTION_STYLE[log.action])}>{log.action}</span>
        <span className="font-semibold">{log.menu}</span>
        {log.target && <span className="text-muted-foreground">· {log.target}</span>}
      </p>
      {(log.field || hasValues) && (
        <div className="mt-1.5 rounded-md bg-secondary px-3 py-2 text-[13px]">
          {log.field && <p className="font-medium">{log.field}</p>}
          {hasValues && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 break-all">
              {log.old_value !== null && (
                <span className={cn('text-muted-foreground', log.new_value !== null && 'line-through')}>
                  {log.old_value}
                </span>
              )}
              {log.old_value !== null && log.new_value !== null && (
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label="에서" />
              )}
              {log.new_value !== null && <span className="font-semibold">{log.new_value}</span>}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/** 수정이력 모달: 수정일시 최신순(서버 정렬) */
export function HistoryDialog({ open, onOpenChange }: HistoryDialogProps) {
  const { client, code } = useAccess();
  const query = useQuery({
    queryKey: historyQueryKey(code),
    queryFn: () => fetchChangeLogs(client),
    enabled: open && code !== null,
    staleTime: 0,
  });
  const logs = query.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-0 sm:max-w-lg">
        <DialogTitle className="text-[17px] font-semibold">수정이력</DialogTitle>
        <DialogDescription className="mt-1">
          누가 언제 무엇을 바꿨는지 최신순으로 보여요
          {logs.length >= HISTORY_LIMIT ? ` (최근 ${HISTORY_LIMIT}건)` : ''}.
        </DialogDescription>
        <div className="-mx-6 mt-3 min-h-0 flex-1 overflow-y-auto border-t px-6">
          {query.isPending ? (
            <div className="space-y-3 py-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : query.isError ? (
            <EmptyState
              icon={RefreshCw}
              message="수정이력을 불러오지 못했어요"
              action={
                <Button variant="outline" onClick={() => void query.refetch()}>
                  다시 시도
                </Button>
              }
            />
          ) : logs.length === 0 ? (
            <EmptyState icon={History} message="아직 수정이력이 없어요" />
          ) : (
            <ul aria-label="수정이력 목록" className="divide-y">
              {logs.map((log) => (
                <LogRow key={log.id} log={log} />
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
