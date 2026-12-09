import { Outlet } from 'react-router';

/** 화면 골격: 배경 + 가운데 정렬 본문(최대 720px, 메인은 화면에서 직접 넓힌다) (5.0) */
export function AppShell() {
  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto w-full max-w-[720px]">
        <Outlet />
      </div>
    </div>
  );
}
