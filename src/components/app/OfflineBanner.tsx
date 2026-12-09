import { WifiOff } from 'lucide-react';

import { useOnline } from '@/hooks/useOnline';

/** 오프라인 안내 배너: AppBar 아래 (5.4) */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 bg-warning px-4 py-2 text-[13px] text-warning-foreground"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      오프라인이에요. 연결되면 다시 동기화해요.
    </div>
  );
}
