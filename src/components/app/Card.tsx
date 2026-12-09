import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

type CardProps = ComponentProps<'div'> & { selected?: boolean };

// 카드: rounded-xl, 패딩 16px, 옅은 그림자. 선택 상태는 primary 테두리 + ring (5.0)
export function Card({ selected = false, className, ...props }: CardProps) {
  return (
    <div
      data-selected={selected || undefined}
      className={cn(
        'rounded-xl border bg-card p-4 shadow-[0_1px_2px_rgb(0_0_0/0.06)]',
        selected && 'border-primary ring-1 ring-primary',
        className,
      )}
      {...props}
    />
  );
}
