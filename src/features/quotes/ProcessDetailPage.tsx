import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, MoreVertical, Plus, SearchX } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { AppBar } from '@/components/app/AppBar';
import { CardSkeleton } from '@/components/app/CardSkeleton';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { EmptyState } from '@/components/app/EmptyState';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/features/access/accessContext';
import { PROGRESS_LABELS, PROGRESS_OPTIONS, ProgressTag } from '@/components/app/ProgressTag';
import { Segmented } from '@/components/app/Segmented';
import { processDeleted, processMemoEdited, processProgressEdited } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import { deleteProcess, updateProcessMemo, updateProcessStatus } from '@/features/project/api';
import type { ProcessProgress } from '@/types/database';
import { projectQueryKey, useProject } from '@/features/project/useProject';
import type { ProcessDetailLocationState } from '@/features/main/ContractorsDialog';
import { ProcessPhotos } from '@/features/photos/ProcessPhotos';
import { CompareTable } from '@/features/quotes/CompareTable';
import { compareRows, vatHints } from '@/features/quotes/compare';
import { QuoteCard } from '@/features/quotes/QuoteCard';
import { QuoteViewSheet } from '@/features/quotes/QuoteViewSheet';
import { FROM_DETAIL } from '@/features/quotes/navigation';
import { useDeleteQuote, useSelectQuote } from '@/features/quotes/useQuoteActions';
import { predecessorNames } from '@/features/quotes/predecessors';
import { parseDate } from '@/lib/dates';
import { formatDateRange } from '@/lib/format';
import { notify, notifyError } from '@/lib/toast';

/** P5 공정 상세 /process/:processId (5.5) */
export function ProcessDetailPage() {
  const { processId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { client, code, canEdit } = useAccess();
  const log = useChangeLog();
  const query = useProject();
  const project = query.data;
  const process = project?.project_processes.find((p) => p.id === processId);

  const select = useSelectQuote();
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; itemCount: number } | null>(null);
  const removeQuote = useDeleteQuote(() => setDeleteTarget(null));
  const [memoOpen, setMemoOpen] = useState(false);
  const [memo, setMemo] = useState('');
  const [deleteProcessOpen, setDeleteProcessOpen] = useState(false);
  // 계약업체 목록에서 왔으면 그 견적 보기를 바로 연다
  const location = useLocation();
  const [viewingId, setViewingId] = useState<string | null>(
    () => (location.state as ProcessDetailLocationState | null)?.viewQuoteId ?? null,
  );

  const saveMemo = useMutation({
    mutationFn: async () => {
      await updateProcessMemo(client, processId!, memo);
      if (project && process) await log(project.id, processMemoEdited(process, memo));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      setMemoOpen(false);
      notify('메모를 저장했어요');
    },
    onError: () => notifyError('저장하지 못했어요'),
  });
  const saveStatus = useMutation({
    mutationFn: async (next: ProcessProgress) => {
      await updateProcessStatus(client, processId!, next);
      if (project && process) await log(project.id, processProgressEdited(process, next));
    },
    onSuccess: async (_, next) => {
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      notify(`진행 상태를 '${PROGRESS_LABELS[next]}'(으)로 바꿨어요`);
    },
    onError: () => notifyError('저장하지 못했어요'),
  });
  const removeProcess = useMutation({
    mutationFn: async () => {
      await deleteProcess(client, processId!);
      if (project && process) await log(project.id, processDeleted(process));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      notify('공정을 삭제했어요');
      navigate('/', { replace: true });
    },
    onError: () => notifyError('삭제하지 못했어요'),
  });

  // 선택된 견적이 맨 위, 나머지는 등록일시 최신순
  const quotes = useMemo(() => {
    const selectedId = process?.selected_quote_id;
    return [...(process?.quotes ?? [])].sort(
      (a, b) =>
        Number(b.id === selectedId) - Number(a.id === selectedId) || b.created_at.localeCompare(a.created_at),
    );
  }, [process]);
  const rows = useMemo(() => compareRows(quotes), [quotes]);
  const hints = useMemo(() => vatHints(rows), [rows]);

  if (!project || !process) {
    return (
      <>
        <AppBar title={process?.name ?? ''} />
        <main className="space-y-3 px-4 pt-3">
          {project ? (
            <EmptyState
              icon={SearchX}
              message="공정을 찾을 수 없어요"
              action={
                <Button variant="outline" onClick={() => navigate('/', { replace: true })}>
                  메인으로
                </Button>
              }
            />
          ) : (
            <CardSkeleton count={3} />
          )}
        </main>
      </>
    );
  }

  const newQuotePath = `/process/${process.id}/quotes/new`;
  const preds = predecessorNames(process, project);
  const start = parseDate(process.default_start)!;
  const end = parseDate(process.default_end)!;

  const viewing = viewingId ? (process.quotes.find((q) => q.id === viewingId) ?? null) : null;

  const menu = canEdit && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="icon" aria-label="더보기">
          <MoreVertical className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem
          onSelect={() => {
            setMemo(process.memo ?? '');
            setMemoOpen(true);
          }}
        >
          공정 메모 편집
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={project.project_processes.length <= 1}
          onSelect={() => setDeleteProcessOpen(true)}
        >
          이 공정 삭제
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <AppBar title={process.name} actions={menu} />
      <OfflineBanner />
      <main className="space-y-3 px-4 pt-3 pb-28">
        <div className="rounded-xl bg-secondary px-4 py-3 text-[14px]">
          <p className="money">
            표준 일정 {formatDateRange(start, end)} · 작업일 {process.duration_days}일
          </p>
          <p className="text-muted-foreground">{preds ? `선행 공정: ${preds}` : '선행 공정 없음'}</p>
          {process.memo && <p className="mt-1 whitespace-pre-wrap">{process.memo}</p>}
        </div>

        {canEdit ? (
          <div>
            <span className="mb-1.5 block text-[14px] font-medium">공사 진행 상태</span>
            <Segmented
              ariaLabel="공사 진행 상태"
              className="grid-cols-3"
              value={saveStatus.isPending && saveStatus.variables ? saveStatus.variables : process.status}
              onValueChange={(v) => v !== process.status && saveStatus.mutate(v)}
              options={PROGRESS_OPTIONS}
            />
          </div>
        ) : (
          process.status !== 'planned' && <ProgressTag status={process.status} />
        )}

        {quotes.length === 0 ? (
          <EmptyState
            icon={FileText}
            message="아직 등록한 견적이 없어요"
            action={
              canEdit && (
                <Button onClick={() => navigate(newQuotePath, { state: FROM_DETAIL })}>견적 등록</Button>
              )
            }
          />
        ) : (
          <>
            <section aria-label="견적 목록" className="space-y-3">
              {quotes.map((q) => (
                <QuoteCard
                  key={q.id}
                  quote={q}
                  selected={process.selected_quote_id === q.id}
                  onSelect={() => select.mutate({ processId: process.id, quoteId: q.id })}
                  onUnselect={() => select.mutate({ processId: process.id, quoteId: null })}
                  onEdit={() => navigate(`/process/${process.id}/quotes/${q.id}`, { state: FROM_DETAIL })}
                  onDelete={() => setDeleteTarget({ id: q.id, itemCount: q.quote_items.length })}
                  onView={() => setViewingId(q.id)}
                  canEdit={canEdit}
                />
              ))}
            </section>
            {rows.length >= 2 && <CompareTable rows={rows} hints={hints} />}
          </>
        )}

        <ProcessPhotos project={project} process={process} />
      </main>

      {canEdit && quotes.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[720px] justify-end px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          <Button
            variant="fab"
            className="pointer-events-auto"
            onClick={() => navigate(newQuotePath, { state: FROM_DETAIL })}
          >
            <Plus className="size-5" aria-hidden />
            견적 등록
          </Button>
        </div>
      )}

      <QuoteViewSheet
        quote={viewing}
        processName={process.name}
        onOpenChange={(open) => !open && setViewingId(null)}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="이 견적을 삭제할까요?"
        description={`항목 ${deleteTarget?.itemCount ?? 0}개도 함께 삭제돼요`}
        confirmLabel="삭제"
        destructive
        onConfirm={() => deleteTarget && removeQuote.mutate(deleteTarget.id)}
      />
      <ConfirmDialog
        open={deleteProcessOpen}
        onOpenChange={setDeleteProcessOpen}
        title={`${process.name} 공정을 삭제할까요?`}
        description={`견적 ${process.quotes.length}건도 함께 삭제돼요.`}
        confirmLabel="삭제"
        destructive
        onConfirm={() => removeProcess.mutate()}
      />
      <ResponsiveSheet
        open={memoOpen}
        onOpenChange={setMemoOpen}
        title="공정 메모"
        footer={
          <Button loading={saveMemo.isPending} onClick={() => saveMemo.mutate()}>
            저장하기
          </Button>
        }
      >
        <Textarea
          aria-label="공정 메모"
          value={memo}
          maxLength={500}
          onChange={(e) => setMemo(e.target.value)}
          rows={4}
        />
      </ResponsiveSheet>
    </>
  );
}
