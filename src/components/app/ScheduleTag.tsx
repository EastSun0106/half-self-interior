import { cn } from '@/lib/utils';

export type ScheduleKind = 'confirmed' | 'partial' | 'default';

// 일정 태그: 표준(점선) · 일부 추정. 확정 일정은 태그를 표시하지 않는다(5.4)
export function ScheduleTag({ kind, className }: { kind: ScheduleKind; className?: string }) {
  if (kind === 'confirmed') return null;
  return (
    <span className={cn('tag', kind === 'default' ? 'tag-default' : 'tag-partial', className)}>
      {kind === 'default' ? '표준' : '일부 추정'}
    </span>
  );
}
