// 설정의 쓰기 동작 공통: 성공 → 견적서 다시 불러오기 + 토스트, 실패 → 오류 토스트
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import type { ProjectClient } from '@/features/access/supabase';
import { projectQueryKey } from '@/features/project/useProject';
import { ScheduleCycleError } from '@/features/timeline/schedule';
import { notify, notifyError } from '@/lib/toast';

export const CYCLE_MESSAGE = '선행 공정이 서로를 기다리게 돼요';

export function useProjectWrite<V>(
  write: (client: ProjectClient, vars: V) => Promise<unknown>,
  { success, onDone }: { success: string; onDone?: () => void },
) {
  const { client, code } = useAccess();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: V) => write(client, vars),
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
