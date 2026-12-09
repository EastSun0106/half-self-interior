import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { AccessContext, type AccessContextValue } from '@/features/access/accessContext';
import { clearActiveCode, getActiveCode, setActiveCode, touchRecent } from '@/features/access/storage';
import { createProjectClient, type ProjectClient } from '@/features/access/supabase';
import { normalizeCode } from '@/lib/shareCode';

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

  const client = useMemo(() => clientFactory(code), [clientFactory, code]);

  const setCode = useCallback(
    (next: string) => {
      const normalized = normalizeCode(next);
      setActiveCode(normalized);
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

  const value = useMemo<AccessContextValue>(
    () => ({ code, client, setCode, clearCode, clearedReason }),
    [code, client, setCode, clearCode, clearedReason],
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}
