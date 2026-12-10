import { Outlet, ScrollRestoration, useMatches } from 'react-router';

import { cn } from '@/lib/utils';

/** 라우트 handle: wide면 1024px 이상에서 본문을 1120px까지 넓힌다(메인·견적서 생성) */
export type RouteHandle = { wide?: boolean };

/** 화면 골격: 배경 + 가운데 정렬 본문(최대 720px) (5.0) */
export function AppShell() {
  const matches = useMatches();
  const wide = matches.some((m) => (m.handle as RouteHandle | undefined)?.wide);
  return (
    <div className="min-h-dvh bg-background">
      <div className={cn('mx-auto w-full max-w-[720px]', wide && 'lg:max-w-[1120px]')}>
        <Outlet />
      </div>
      {/* 새 화면은 맨 위에서 시작, 뒤로 가기는 보던 위치로 복원 */}
      <ScrollRestoration />
    </div>
  );
}
