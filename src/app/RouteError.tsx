import { TriangleAlert } from 'lucide-react';
import { useRouteError } from 'react-router';

import { Button } from '@/components/ui/button';

/** 화면을 그리다 예상치 못한 오류가 나면 기본 오류 화면 대신 안내(새로고침·처음으로) */
export function RouteError() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <main className="mx-auto flex min-h-dvh max-w-[720px] flex-col items-center justify-center gap-3 px-6 text-center">
      <TriangleAlert className="size-8 text-muted-foreground" aria-hidden />
      <h1 className="text-[17px] font-semibold">화면을 불러오지 못했어요</h1>
      <p className="text-[14px] text-muted-foreground">
        잠시 후 다시 시도해 주세요. 저장한 견적서 데이터는 그대로 남아 있어요.
      </p>
      <div className="mt-2 grid w-full max-w-xs grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => window.location.assign('/start')}>
          처음으로
        </Button>
        <Button onClick={() => window.location.reload()}>새로고침</Button>
      </div>
    </main>
  );
}
