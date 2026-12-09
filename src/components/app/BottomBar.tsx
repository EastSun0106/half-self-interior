import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type BottomBarProps = { children: ReactNode; className?: string };

/** 모바일 하단 고정 바(.sticky-total). 사용하는 화면은 본문 아래 여백(BottomBarSpacer)을 둔다 */
export function BottomBar({ children, className }: BottomBarProps) {
  return <div className={cn('sticky-total lg:hidden', className)}>{children}</div>;
}

/** 하단 바 높이만큼 본문 아래 여백 확보 */
export function BottomBarSpacer({ className }: { className?: string }) {
  return <div aria-hidden className={cn('h-28 lg:hidden', className)} />;
}
