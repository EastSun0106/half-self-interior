import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type EmptyStateProps = { icon: LucideIcon; message: string; action?: ReactNode };

// 빈 상태: 아이콘 32px(muted) + 문구 1줄 + 버튼 1개, 가운데 정렬. 일러스트 사용 안 함 (5.0)
export function EmptyState({ icon: Icon, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <Icon className="size-8 text-muted-foreground" aria-hidden />
      <p className="text-[15px] text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}
