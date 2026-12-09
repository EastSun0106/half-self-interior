import { createContext, useContext } from 'react';

import type { ProjectClient } from '@/features/access/supabase';

export type AccessContextValue = {
  /** 현재 공유코드(정규화된 8자) 또는 null */
  code: string | null;
  /** 현재 코드를 헤더에 실은 Supabase 클라이언트 */
  client: ProjectClient;
  /** 코드 저장 + 최근 목록 갱신 */
  setCode: (code: string) => void;
  /** 이 기기에서 코드만 지운다(견적서 데이터는 그대로). invalidated: 코드가 무효라 지운 경우 */
  clearCode: (reason?: 'invalidated') => void;
  /** 마지막으로 코드를 지운 이유(AccessGuard가 /start 안내에 쓴다) */
  clearedReason: 'invalidated' | null;
};

export const AccessContext = createContext<AccessContextValue | null>(null);

export function useAccess(): AccessContextValue {
  const value = useContext(AccessContext);
  if (!value) throw new Error('useAccess는 AccessProvider 안에서만 쓸 수 있어요');
  return value;
}

/** 무효 코드로 /start 에 보낼 때 쓰는 라우터 state (5.1·5.2) */
export type StartLocationState = {
  /** 저장된 코드가 무효라 튕겨 온 경우 상단 안내 박스 */
  invalidated?: boolean;
  /** 입력창에 미리 채울 코드와 오류 */
  prefill?: string;
  error?: 'notFound';
};
