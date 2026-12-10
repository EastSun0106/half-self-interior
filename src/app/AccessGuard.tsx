import { Navigate, Outlet } from 'react-router';

import { useAccess, type StartLocationState } from '@/features/access/accessContext';
import { NicknamePage } from '@/features/access/NicknamePage';

/**
 * 저장된 공유코드가 없으면 /start 로 보낸다(4장). /start·/new·/join/:code 는 이 가드 밖에 둔다.
 * 수정 코드인데 이 기기에 닉네임이 없으면 닉네임부터 받는다(보기 전용 링크는 받지 않음).
 */
export function AccessGuard() {
  const { code, clearedReason, canEdit, nickname } = useAccess();
  if (!code) {
    // 무효 코드로 지워졌다면 /start 상단에 안내 박스를 띄운다
    const state: StartLocationState | undefined =
      clearedReason === 'invalidated' ? { invalidated: true } : undefined;
    return <Navigate to="/start" replace state={state} />;
  }
  if (canEdit && !nickname) return <NicknamePage />;
  return <Outlet />;
}

/** 수정 전용 화면(견적 등록·수정, 설정): 보기 전용 링크면 메인으로 */
export function EditGuard() {
  const { canEdit } = useAccess();
  return canEdit ? <Outlet /> : <Navigate to="/" replace />;
}
