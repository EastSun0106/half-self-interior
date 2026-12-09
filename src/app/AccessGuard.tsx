import { Navigate, Outlet } from 'react-router';

import { useAccess } from '@/features/access/accessContext';

/** 저장된 공유코드가 없으면 /start 로 보낸다(4장). /start·/new·/join/:code 는 이 가드 밖에 둔다 */
export function AccessGuard() {
  const { code } = useAccess();
  if (!code) return <Navigate to="/start" replace />;
  return <Outlet />;
}
