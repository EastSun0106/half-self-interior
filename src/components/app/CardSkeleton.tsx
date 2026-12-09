import { useEffect, useState } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

/** 로딩 자리표시: 카드 모양 회색 블록 N개. 300ms 안에 끝나는 로딩이면 표시하지 않는다 (5.0) */
export function CardSkeleton({ count = 3, delayMs = 300 }: { count?: number; delayMs?: number }) {
  const [visible, setVisible] = useState(delayMs === 0);

  useEffect(() => {
    if (delayMs === 0) return;
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!visible) return null;
  return (
    <div className="space-y-3" aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-28 rounded-xl bg-secondary" />
      ))}
    </div>
  );
}
