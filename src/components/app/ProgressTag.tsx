import { Check, Hammer } from 'lucide-react';

import type { ProcessProgress } from '@/types/database';
import { cn } from '@/lib/utils';

export const PROGRESS_LABELS: Record<ProcessProgress, string> = {
  planned: '예정',
  in_progress: '진행 중',
  done: '완료',
};

export const PROGRESS_OPTIONS = (['planned', 'in_progress', 'done'] as const).map((value) => ({
  value,
  label: PROGRESS_LABELS[value],
}));

/** 공정 진행 상태 태그(예정은 표시하지 않음). 아이콘과 글자를 함께 써서 색만으로 전달하지 않는다 */
export function ProgressTag({ status, className }: { status: ProcessProgress; className?: string }) {
  if (status === 'planned') return null;
  const done = status === 'done';
  const Icon = done ? Check : Hammer;
  return (
    <span
      className={cn(
        'badge-status',
        done ? 'bg-secondary text-foreground' : 'bg-info text-info-foreground',
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {done ? '공사 완료' : '공사 중'}
    </span>
  );
}
