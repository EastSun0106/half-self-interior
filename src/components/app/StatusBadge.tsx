import { cn } from '@/lib/utils';

export type ProcessStatus = 'none' | 'pending' | 'selected';

type StatusBadgeProps = { status: ProcessStatus; quoteCount?: number; className?: string };

// 공정 상태 배지: 색과 글자를 함께 써서 상태를 전달한다(5.0, 5.4)
export function StatusBadge({ status, quoteCount = 0, className }: StatusBadgeProps) {
  const label = status === 'none' ? '견적 없음' : status === 'pending' ? `견적 ${quoteCount}건` : '선정 완료';
  return <span className={cn('badge-status', `badge-${status}`, className)}>{label}</span>;
}
