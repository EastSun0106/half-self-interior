import { Navigate, Outlet } from 'react-router';

import { useAccess, type StartLocationState } from '@/features/access/accessContext';

/** 저장된 공유코드가 없으면 /start 로 보낸다(4장). /start·/new·/join/:code 는 이 가드 밖에 둔다 */
export function AccessGuard() {
  const { code, clearedReason } = useAccess();
  if (!code) {
    // 무효 코드로 지워졌다면 /start 상단에 안내 박스를 띄운다
    const state: StartLocationState | undefined =
      clearedReason === 'invalidated' ? { invalidated: true } : undefined;
    return <Navigate to="/start" replace state={state} />;
  }
  return <Outlet />;
}
