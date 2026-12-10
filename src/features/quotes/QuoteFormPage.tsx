import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MoreVertical, SearchX } from 'lucide-react';
import { Controller, FormProvider, useForm, useWatch, type Control } from 'react-hook-form';
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router';

import { AppBar } from '@/components/app/AppBar';
import { BottomBar, BottomBarSpacer } from '@/components/app/BottomBar';
import { Card } from '@/components/app/Card';
import { CardSkeleton } from '@/components/app/CardSkeleton';
import { CheckboxField } from '@/components/app/CheckboxField';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { EmptyState } from '@/components/app/EmptyState';
import { Field } from '@/components/app/Field';
import { Money } from '@/components/app/Money';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/features/access/accessContext';
import type { ProcessDetail, ProjectDetail, QuoteDetail } from '@/features/project/api';
import { projectQueryKey, useProject } from '@/features/project/useProject';
import { AttachmentsEditor, useAttachmentDraft } from '@/features/files/AttachmentsEditor';
import { deleteFiles, insertFiles, updateFileMemos } from '@/features/files/api';
import { diffQuote, filesChanged } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import { fetchQuoteUpdatedAt, saveQuote, toQuoteDraft, toSaveQuoteArgs } from '@/features/quotes/api';
import { calcQuote } from '@/features/quotes/calc';
import { ItemsEditor } from '@/features/quotes/ItemsEditor';
import type { QuoteFormLocationState } from '@/features/quotes/navigation';
import {
  BATHROOM_KEY,
  BATHROOM_PREFIX,
  defaultGroups,
  newQuoteForm,
  quoteFormSchema,
  quoteToForm,
  type QuoteFormValues,
} from '@/features/quotes/schemas';
import { useDeleteQuote } from '@/features/quotes/useQuoteActions';
import { VatCheckbox } from '@/features/quotes/VatCheckbox';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { parseDate } from '@/lib/dates';
import { formatNumber, formatPhone, formatShortDate, parseAmount } from '@/lib/format';
import { notify, notifyError } from '@/lib/toast';

/** P6 업체 견적 등록·수정 /process/:processId/quotes/new | /:quoteId (5.6) */
export function QuoteFormPage() {
  const { processId, quoteId } = useParams();
  const navigate = useNavigate();
  const { data: project } = useProject();
  const process = project?.project_processes.find((p) => p.id === processId);
  const quote = quoteId ? process?.quotes.find((q) => q.id === quoteId) : undefined;
  const missing = project && (!process || (quoteId && !quote));

  if (!project || !process || missing) {
    return (
      <>
        <AppBar title={process ? `${process.name} 견적` : ''} />
        <main className="space-y-3 px-4 pt-3">
          {missing ? (
            <EmptyState
              icon={SearchX}
              message={process ? '견적을 찾을 수 없어요' : '공정을 찾을 수 없어요'}
              action={
                <Button
                  variant="outline"
                  onClick={() => navigate(process ? `/process/${process.id}` : '/', { replace: true })}
                >
                  돌아가기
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
  // 폴링으로 데이터가 갱신돼도 입력 중인 폼은 처음 불러온 값을 유지한다
  return <QuoteForm key={quoteId ?? 'new'} project={project} process={process} quote={quote} />;
}

type QuoteFormProps = { project: ProjectDetail; process: ProcessDetail; quote?: QuoteDetail };

function QuoteForm({ project, process, quote }: QuoteFormProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { client, code, nickname } = useAccess();
  const log = useChangeLog();
  const files = useAttachmentDraft(quote?.quote_files ?? []);
  const isDesktop = useIsDesktop();
  const isEdit = quote !== undefined;
  const detailPath = `/process/${process.id}`;
  const location = useLocation();
  // P5에서 왔으면 한 칸 뒤로, 메인 등에서 바로 왔으면 P5로 교체
  const fromDetail = (location.state as QuoteFormLocationState | null)?.fromDetail === true;
  const backToDetail = () => (fromDetail ? navigate(-1) : navigate(detailPath, { replace: true }));
  // 화면을 연 시점의 서버 updated_at(동시 수정 감지)
  const [loadedAt] = useState(quote?.updated_at ?? null);

  // 욕실 견적: 욕실 개수만큼 욕실1~욕실n 묶음으로 나눠 입력
  const groupPrefix = process.key === BATHROOM_KEY ? BATHROOM_PREFIX : undefined;
  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(quoteFormSchema),
    mode: 'onTouched',
    defaultValues: quote
      ? quoteToForm(quote, process.key, process.selected_quote_id === quote.id)
      : newQuoteForm(
          process.selected_quote_id !== null,
          groupPrefix ? defaultGroups(groupPrefix, Math.max(1, project.bathroom_count)) : [],
        ),
  });
  const { register, control, handleSubmit, formState } = form;

  const [overwriteOpen, setOverwriteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, setPending] = useState<QuoteFormValues | null>(null);
  const saved = useRef(false);
  // 이탈 확인 창에서 [나가기]를 눌렀는지
  const leaving = useRef(false);

  const save = useMutation({
    mutationFn: async (values: QuoteFormValues) => {
      const args = toSaveQuoteArgs(values, {
        projectId: project.id,
        processId: process.id,
        quoteId: quote?.id,
      });
      const savedId = await saveQuote(client, args);
      // 수정이력: 바뀐 칸·항목 + (저장 후 메인 표시로 바뀌었으면) 선택 변경
      const entries = diffQuote(process.name, quote, toQuoteDraft(args));
      if (values.selectAfterSave && process.selected_quote_id !== savedId) {
        const prev = process.quotes.find((q) => q.id === process.selected_quote_id)?.company_name ?? '없음';
        entries.push({
          menu: '견적 선택',
          action: '수정',
          target: process.name,
          field: '메인 표시 견적',
          oldValue: prev,
          newValue: args.p_quote.company_name,
        });
      }
      await log(project.id, entries);
      // 첨부파일: 견적이 저장된 뒤 반영. 실패해도 견적은 저장됐으므로 다시 저장(중복 등록)하지 않게 경고만
      let filesFailed = false;
      if (files.changed) {
        try {
          const removedNames = (quote?.quote_files ?? [])
            .filter((f) => files.removed.includes(f.id))
            .map((f) => f.name);
          await deleteFiles(client, files.removed);
          await updateFileMemos(client, files.memoChanges);
          await insertFiles(client, { projectId: project.id, quoteId: savedId, nickname }, files.pending);
          await log(
            project.id,
            filesChanged(
              process.name,
              args.p_quote.company_name,
              files.pending.map((f) => (f.memo.trim() ? `${f.name} (${f.memo.trim()})` : f.name)),
              removedNames,
              files.memoChanges,
            ),
          );
        } catch {
          filesFailed = true;
        }
      }
      return { savedId, filesFailed };
    },
    onSuccess: async ({ filesFailed }) => {
      saved.current = true;
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      if (filesFailed)
        notifyError('견적은 저장했지만 첨부파일 일부를 올리지 못했어요. 수정 화면에서 다시 추가해 주세요');
      else notify('견적을 저장했어요');
      void backToDetail();
    },
    onError: (_e, values) => notifyError('저장하지 못했어요', () => save.mutate(values)),
  });
  const remove = useDeleteQuote(() => {
    saved.current = true;
    void backToDetail();
  });

  // 이탈 확인: 변경 후 뒤로가기(저장·삭제 후 이동은 제외)
  // formState는 렌더 중 읽어야 구독된다
  const isDirty = formState.isDirty || files.changed;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && !saved.current && currentLocation.pathname !== nextLocation.pathname,
  );

  const onValid = async (values: QuoteFormValues) => {
    setPending(values);
    if (isEdit) {
      // 동시 수정 감지(12장): 화면을 연 뒤 서버의 updated_at이 바뀌었으면 확인
      try {
        const current = await fetchQuoteUpdatedAt(client, quote.id);
        if (current !== loadedAt) return setOverwriteOpen(true);
      } catch {
        // 확인이 실패해도 저장을 시도한다(마지막 저장 우선)
      }
    }
    save.mutate(values);
  };
  const onInvalid = () => {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('main [aria-invalid="true"]');
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    });
  };
  const submit = handleSubmit(onValid, onInvalid);

  const dStart = parseDate(process.default_start)!;
  const dEnd = parseDate(process.default_end)!;
  const errors = formState.errors;

  const menu = isEdit ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="icon" aria-label="더보기">
          <MoreVertical className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
          삭제
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : undefined;

  const basics = (
    <div className="space-y-4">
      <Field label="업체명" required error={errors.companyName?.message}>
        {(c) => (
          <Input {...c} {...register('companyName')} autoFocus={!isEdit} maxLength={40} autoComplete="off" />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="시공자명" error={errors.workerName?.message}>
          {(c) => <Input {...c} {...register('workerName')} maxLength={20} autoComplete="off" />}
        </Field>
        <Field label="연락처" error={errors.phone?.message}>
          {(c) => (
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input
                  {...c}
                  {...field}
                  onChange={(e) => field.onChange(formatPhone(e.target.value))}
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="010-0000-0000"
                />
              )}
            />
          )}
        </Field>
      </div>
      <div>
        {/* 날짜 칸이 칸 너비를 넘지 않도록 min-w-0(위 시공자명·연락처와 같은 간격 유지) */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="착공일" className="min-w-0">
            {(c) => <Input {...c} {...register('startDate')} type="date" />}
          </Field>
          <Field label="완공일" className="min-w-0" error={errors.endDate?.message}>
            {(c) => <Input {...c} {...register('endDate')} type="date" />}
          </Field>
        </div>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          비워 두면 표준 일정({formatShortDate(dStart).replace(/\(.\)/, '')}~
          {formatShortDate(dEnd).replace(/\(.\)/, '')})으로 표시돼요
        </p>
      </div>
      <Controller
        control={control}
        name="vatExcluded"
        render={({ field }) => <VatCheckbox checked={field.value} onChange={field.onChange} />}
      />
      <Field label="견적일">{(c) => <Input {...c} {...register('quoteDate')} type="date" />}</Field>
    </div>
  );

  const extras = (
    <div className="space-y-2">
      <Field label="메모" error={errors.memo?.message}>
        {(c) => <Textarea {...c} {...register('memo')} rows={3} maxLength={1000} />}
      </Field>
      <Controller
        control={control}
        name="selectAfterSave"
        render={({ field }) => (
          <CheckboxField
            checked={field.value}
            onCheckedChange={field.onChange}
            label="저장 후 이 견적을 메인에 표시"
          />
        )}
      />
    </div>
  );

  const items = <ItemsEditor processKey={process.key} processName={process.name} groupPrefix={groupPrefix} />;
  const attachments = (
    <AttachmentsEditor quoteId={quote?.id} saved={quote?.quote_files ?? []} draft={files} />
  );

  return (
    <FormProvider {...form}>
      <AppBar title={`${process.name} 견적 ${isEdit ? '수정' : '등록'}`} actions={menu} />
      <OfflineBanner />
      <main className="px-4 pt-3 pb-6">
        <form onSubmit={submit} noValidate>
          {isDesktop ? (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-6">
              <div className="space-y-6">
                {basics}
                {attachments}
                {extras}
              </div>
              <div className="space-y-4">
                <Card>{items}</Card>
                <Card className="sticky top-20">
                  <Totals control={control} />
                  <Button type="submit" className="mt-3" loading={save.isPending}>
                    저장하기
                  </Button>
                </Card>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {basics}
              {items}
              {attachments}
              {extras}
              <BottomBarSpacer className="h-36" />
            </div>
          )}
        </form>
      </main>

      {!isDesktop && (
        <BottomBar>
          <Totals control={control} />
          <Button type="button" className="mt-2" loading={save.isPending} onClick={() => void submit()}>
            저장하기
          </Button>
        </BottomBar>
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        // [나가기]를 누르면 onConfirm(proceed) 직후 닫힘 이벤트가 이어서 온다.
        // 이때 reset()을 부르면 방금 진행한 이동이 취소되므로, 나가는 중에는 reset하지 않는다
        onOpenChange={(open) => !open && !leaving.current && blocker.state === 'blocked' && blocker.reset()}
        title="저장하지 않은 변경 사항이 있어요. 나갈까요?"
        confirmLabel="나가기"
        cancelLabel="계속 작성"
        destructive
        onConfirm={() => {
          if (blocker.state !== 'blocked') return;
          leaving.current = true;
          blocker.proceed();
        }}
      />
      <ConfirmDialog
        open={overwriteOpen}
        onOpenChange={setOverwriteOpen}
        title="다른 사람이 먼저 수정했어요. 덮어쓸까요?"
        description="덮어쓰면 다른 사람이 저장한 내용은 사라져요."
        confirmLabel="덮어쓰기"
        onConfirm={() => pending && save.mutate(pending)}
      />
      {quote && (
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="이 견적을 삭제할까요?"
          description={`항목 ${quote.quote_items.length}개도 함께 삭제돼요`}
          confirmLabel="삭제"
          destructive
          onConfirm={() => remove.mutate(quote.id)}
        />
      )}
    </FormProvider>
  );
}

/** 합계(5.6 9번): 입력할 때마다 calcQuote로 즉시 계산 */
function Totals({ control }: { control: Control<QuoteFormValues> }) {
  const items = useWatch({ control, name: 'items' });
  const vatExcluded = useWatch({ control, name: 'vatExcluded' });
  const a = calcQuote(
    items.map((i) => ({ amount: parseAmount(i.amount) ?? 0, isChecked: i.isChecked })),
    vatExcluded,
  );
  return (
    <div className="flex items-end justify-between gap-3" aria-live="polite">
      <div className="min-w-0 text-[12px] leading-5">
        <p className="money text-muted-foreground">
          {vatExcluded
            ? `체크 ${a.checkedCount}개 · 공급가 ${formatNumber(a.checkedSubtotal)}`
            : `체크 ${a.checkedCount}개 합계 ${formatNumber(a.checkedSubtotal)}`}
        </p>
        {vatExcluded && <p className="money text-info-foreground">부가세 10% +{formatNumber(a.vat)}</p>}
      </div>
      <div className="text-right">
        <p className="text-[12px] text-muted-foreground">최종 금액</p>
        <Money value={a.total} className="text-[20px] font-bold" />
      </div>
    </div>
  );
}
