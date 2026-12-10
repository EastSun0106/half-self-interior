// 설정의 쓰기 동작 공통: 성공 → 수정이력 저장 + 견적서 다시 불러오기 + 토스트, 실패 → 오류 토스트
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import type { ProjectClient } from '@/features/access/supabase';
import type { ChangeEntry } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import { projectQueryKey } from '@/features/project/useProject';
import { ScheduleCycleError } from '@/features/timeline/schedule';
import { notify, notifyError } from '@/lib/toast';

export const CYCLE_MESSAGE = '선행 공정이 서로를 기다리게 돼요';

type WriteOptions<V> = {
  success: string;
  onDone?: () => void;
  /** 수정이력: 저장 전 값으로 계산해 두었다가 저장이 성공하면 남긴다 */
  history?: { projectId: string; entries: (vars: V) => ChangeEntry[] };
};

export function useProjectWrite<V>(
  write: (client: ProjectClient, vars: V) => Promise<unknown>,
  { success, onDone, history }: WriteOptions<V>,
) {
  const { client, code } = useAccess();
  const queryClient = useQueryClient();
  const log = useChangeLog();
  return useMutation({
    mutationFn: async (vars: V) => {
      const entries = history?.entries(vars) ?? [];
      await write(client, vars);
      if (history) await log(history.projectId, entries);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      notify(success);
      onDone?.();
    },
    onError: (error) => {
      // 순환 오류는 화면 안에서 안내한다
      if (error instanceof ScheduleCycleError) return;
      notifyError('저장하지 못했어요');
    },
  });
}
