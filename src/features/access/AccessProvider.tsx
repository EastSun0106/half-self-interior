import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { AccessContext, type AccessContextValue } from '@/features/access/accessContext';
import {
  clearActiveCode,
  getActiveCode,
  getNickname,
  getRole,
  setActiveCode,
  setNickname as saveNickname,
  setRole,
  touchRecent,
} from '@/features/access/storage';
import { createProjectClient, type ProjectClient } from '@/features/access/supabase';
import { normalizeCode } from '@/lib/shareCode';
import type { AccessRole } from '@/types/database';

type AccessProviderProps = {
  children: ReactNode;
  /** 테스트에서 가짜 클라이언트를 넣을 때 사용 */
  clientFactory?: (code: string | null) => ProjectClient;
};

/** 공유코드 상태 제공(8.2): 코드가 바뀌면 클라이언트를 새로 만들고 캐시를 비운다 */
export function AccessProvider({ children, clientFactory = createProjectClient }: AccessProviderProps) {
  const queryClient = useQueryClient();
  const [code, setCodeState] = useState<string | null>(() => getActiveCode());
  const [clearedReason, setClearedReason] = useState<'invalidated' | null>(null);
  // 닉네임 저장 후 다시 읽도록 하는 버전 값
  const [nicknameVersion, setNicknameVersion] = useState(0);

  const client = useMemo(() => clientFactory(code), [clientFactory, code]);
  const role: AccessRole = code ? getRole(code) : 'edit';
  // eslint-disable-next-line react-hooks/exhaustive-deps -- nicknameVersion: 저장 후 다시 읽기
  const nickname = useMemo(() => (code ? getNickname(code) : null), [code, nicknameVersion]);

  const setCode = useCallback(
    (next: string, nextRole: AccessRole = 'edit') => {
      const normalized = normalizeCode(next);
      setActiveCode(normalized);
      setRole(normalized, nextRole);
      touchRecent(normalized);
      queryClient.clear();
      setClearedReason(null);
      setCodeState(normalized);
    },
    [queryClient],
  );

  const clearCode = useCallback(
    (reason?: 'invalidated') => {
      clearActiveCode();
      queryClient.clear();
      setClearedReason(reason ?? null);
      setCodeState(null);
    },
    [queryClient],
  );

  const setNickname = useCallback(
    (value: string) => {
      if (!code) return;
      saveNickname(code, value);
      setNicknameVersion((v) => v + 1);
    },
    [code],
  );

  const value = useMemo<AccessContextValue>(
    () => ({
      code,
      client,
      role,
      canEdit: role === 'edit',
      nickname,
      setCode,
      setNickname,
      clearCode,
      clearedReason,
    }),
    [code, client, role, nickname, setCode, setNickname, clearCode, clearedReason],
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}
