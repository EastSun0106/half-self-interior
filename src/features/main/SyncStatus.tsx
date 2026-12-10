import { Eye, Link2 } from 'lucide-react';

import { useNow } from '@/hooks/useNow';
import { relativeTime } from '@/lib/format';
import { formatCode } from '@/lib/shareCode';
import { cn } from '@/lib/utils';

type SyncStatusProps = {
  code: string;
  /** 마지막 동기화 시각(ms) */
  updatedAt: number;
  failed: boolean;
  fetching: boolean;
  onShare: () => void;
  /** 보기 전용 링크로 들어온 경우: 코드 대신 "보기 전용" 표시(공유 불가) */
  readOnly?: boolean;
  onRetry: () => void;
};

/** 코드·동기화 줄(5.4 1번): 코드 칩(탭 → 공유 시트) + "12초 전 동기화" / "동기화 실패 · 다시 시도" */
export function SyncStatus({
  code,
  updatedAt,
  failed,
  fetching,
  onShare,
  onRetry,
  readOnly = false,
}: SyncStatusProps) {
  const now = useNow(5_000);
  return (
    <div className="flex items-center justify-between gap-2">
      {readOnly ? (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary px-3 text-[13px] font-semibold text-muted-foreground">
          <Eye className="size-3.5" aria-hidden />
          보기 전용
        </span>
      ) : (
        <button
          type="button"
          onClick={onShare}
          aria-label={`공유코드 ${formatCode(code)}, 공유하기`}
          className="money press inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] font-semibold outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Link2 className="size-3.5" aria-hidden />
          {formatCode(code)}
        </button>
      )}
      {failed ? (
        <button
          type="button"
          onClick={onRetry}
          className="press min-h-8 rounded-md px-1 text-[13px] font-medium text-destructive hover:underline"
        >
          동기화 실패 · 다시 시도
        </button>
      ) : (
        <span
          className={cn('text-[13px] text-muted-foreground', fetching && 'animate-pulse')}
          aria-live="off"
        >
          {relativeTime(updatedAt, now)} 동기화
        </span>
      )}
    </div>
  );
}
