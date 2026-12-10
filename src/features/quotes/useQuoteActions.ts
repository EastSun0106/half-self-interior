// 견적 선택·삭제 동작(12장): 선택은 낙관적 업데이트 후 실패 시 롤백, 삭제는 무효화. 성공하면 수정이력을 남긴다
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import { quoteDeleted, quoteSelected } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import type { ProjectDetail } from '@/features/project/api';
import { projectQueryKey } from '@/features/project/useProject';
import { deleteQuote, setSelectedQuote } from '@/features/quotes/api';
import { notify, notifyError } from '@/lib/toast';

type SelectVars = { processId: string; quoteId: string | null };

export function useSelectQuote() {
  const { client, code } = useAccess();
  const queryClient = useQueryClient();
  const log = useChangeLog();
  const key = projectQueryKey(code);

  const mutation = useMutation({
    mutationFn: ({ processId, quoteId }: SelectVars) => setSelectedQuote(client, processId, quoteId),
    onMutate: async ({ processId, quoteId }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ProjectDetail>(key);
      if (previous) {
        queryClient.setQueryData<ProjectDetail>(key, {
          ...previous,
          project_processes: previous.project_processes.map((p) =>
            p.id === processId ? { ...p, selected_quote_id: quoteId } : p,
          ),
        });
      }
      return { previous };
    },
    onSuccess: (_d, { processId, quoteId }, context) => {
      notify(quoteId ? '메인에 반영했어요' : '선택을 해제했어요');
      const process = context?.previous?.project_processes.find((p) => p.id === processId);
      if (context?.previous && process) void log(context.previous.id, quoteSelected(process, quoteId));
    },
    onError: (_e, vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      notifyError('저장하지 못했어요', () => mutation.mutate(vars));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  return mutation;
}

export function useDeleteQuote(onDeleted?: () => void) {
  const { client, code } = useAccess();
  const queryClient = useQueryClient();
  const log = useChangeLog();
  return useMutation({
    mutationFn: async (quoteId: string) => {
      // 이력용: 지우기 전 견적·공정
      const project = queryClient.getQueryData<ProjectDetail>(projectQueryKey(code));
      const process = project?.project_processes.find((p) => p.quotes.some((q) => q.id === quoteId));
      const quote = process?.quotes.find((q) => q.id === quoteId);
      await deleteQuote(client, quoteId);
      if (project && process && quote) await log(project.id, quoteDeleted(process.name, quote));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      notify('견적을 삭제했어요');
      onDeleted?.();
    },
    onError: () => notifyError('삭제하지 못했어요'),
  });
}
