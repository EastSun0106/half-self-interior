import type { ComponentProps } from 'react';
import { X } from 'lucide-react';

import { cn } from '@/lib/utils';

type ChipProps = Omit<ComponentProps<'button'>, 'onClick'> & {
  pressed?: boolean;
  onClick?: () => void;
  /** ✕ 버튼(직접 입력 공정·날짜 칩 삭제) */
  onRemove?: () => void;
  removeLabel?: string;
  /** 누를 수 없는 표시용 칩(다른 버튼 안에 넣을 때) */
  decorative?: boolean;
};

// 칩: h-9 pill. 선택 시 primary 테두리 + accent 배경 + 굵게, aria-pressed (5.0)
export function Chip({
  pressed = false,
  onClick,
  onRemove,
  removeLabel,
  decorative = false,
  className,
  children,
  ...props
}: ChipProps) {
  const base = cn(
    'inline-flex h-9 items-center rounded-full border border-input bg-card text-[14px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
    pressed && 'border-primary bg-accent font-semibold text-accent-foreground',
  );

  if (decorative) {
    return <span className={cn(base, 'px-3', className)}>{children}</span>;
  }

  if (onRemove) {
    return (
      <span className={cn(base, 'pr-1 pl-3', className)}>
        {children}
        <button
          type="button"
          aria-label={removeLabel ?? '삭제'}
          onClick={onRemove}
          className="ml-1 inline-flex size-7 items-center justify-center rounded-full hover:bg-accent"
        >
          <X className="size-4" aria-hidden />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(base, 'px-3 hover:bg-accent', className)}
      {...props}
    >
      {children}
    </button>
  );
}
