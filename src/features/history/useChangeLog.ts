// 저장 성공 뒤 수정이력 남기기. 이력 저장이 실패해도 본 작업은 이미 끝났으므로 알림만 한다
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import { insertChangeLogs } from '@/features/history/api';
import type { ChangeEntry } from '@/features/history/diff';
import { notifyError } from '@/lib/toast';

export const historyQueryKey = (code: string | null) => ['history', code] as const;

export function useChangeLog() {
  const { client, code, nickname } = useAccess();
  const queryClient = useQueryClient();
  return useCallback(
    async (projectId: string, entries: ChangeEntry[]) => {
      if (!nickname || entries.length === 0) return;
      try {
        await insertChangeLogs(client, projectId, nickname, entries);
        await queryClient.invalidateQueries({ queryKey: historyQueryKey(code) });
      } catch {
        notifyError('수정이력을 남기지 못했어요');
      }
    },
    [client, code, nickname, queryClient],
  );
}
