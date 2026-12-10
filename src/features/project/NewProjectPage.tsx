import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Controller, FormProvider, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { AppBar } from '@/components/app/AppBar';
import { BottomBar, BottomBarSpacer } from '@/components/app/BottomBar';
import { Field } from '@/components/app/Field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/features/access/accessContext';
import { setNickname as saveNickname, touchRecent } from '@/features/access/storage';
import { NICKNAME_MAX, nicknameError } from '@/features/access/api';
import { createProject } from '@/features/project/api';
import { BasicInfoFields } from '@/features/project/BasicInfoFields';
import { ExtraInfoSection } from '@/features/project/ExtraInfoFields';
import { ProcessPicker } from '@/features/project/ProcessPicker';
import { SchedulePreview } from '@/features/project/SchedulePreview';
import { scheduleInputFromForm } from '@/features/project/scheduleInput';
import {
  defaultProjectForm,
  projectFormSchema,
  type ProjectFormInput,
  type ProjectFormOutput,
} from '@/features/project/schemas';
import { ShareCodeModal } from '@/features/project/ShareCodeModal';
import { computeSchedule, ScheduleCycleError } from '@/features/timeline/schedule';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { notifyError } from '@/lib/toast';

/** 오류가 나면 이 순서로 첫 오류 필드에 스크롤·포커스한다 */
const FIELD_ORDER: { name: keyof ProjectFormInput; extra?: boolean }[] = [
  { name: 'apartmentName' },
  { name: 'areaPyeong' },
  { name: 'unitType' },
  { name: 'startDate' },
  { name: 'selectedKeys' },
  { name: 'customProcesses' },
  { name: 'moveInDate', extra: true },
  { name: 'budget', extra: true },
  { name: 'nonWorkingWeekdays', extra: true },
  { name: 'memo', extra: true },
];

/** 필드 이름 → 포커스할 요소(공정 선택은 묶음 전체) */
function elementFor(name: keyof ProjectFormInput): HTMLElement | null {
  if (name === 'selectedKeys' || name === 'customProcesses') return document.getElementById('process-picker');
  return (
    document.querySelector<HTMLElement>(`[name="${name}"]`) ??
    document.querySelector<HTMLElement>('[aria-invalid="true"]')
  );
}

/** P3 견적서 생성 /new (5.3): 필수 4개 입력 → 표준 일정 미리보기 → 생성 → 공유코드 발급 */
export function NewProjectPage() {
  const navigate = useNavigate();
  const { client, setCode } = useAccess();
  const [extraOpen, setExtraOpen] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  // 만든 사람 닉네임(견적서 폼과 별도로 관리: 설정의 기본 정보 수정에는 없음)
  const [nickname, setNicknameValue] = useState('');
  const [nicknameMsg, setNicknameMsg] = useState<string | null>(null);

  const methods = useForm<ProjectFormInput, unknown, ProjectFormOutput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: defaultProjectForm,
    mode: 'onTouched',
    // 첫 오류 포커스는 onInvalid가 직접 한다(맨 위 닉네임 칸이 폼 밖 상태라 RHF가 모름)
    shouldFocusError: false,
  });
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = methods;

  // 미리보기: 입력이 바뀌면 300ms 뒤 다시 계산(필수값이 모두 유효할 때만)
  const values = useWatch({ control }) as ProjectFormInput;
  const debounced = useDebouncedValue(values, 300);
  const preview = useMemo(() => {
    const input = scheduleInputFromForm(debounced);
    if (!input) return null;
    try {
      return { input, schedule: computeSchedule(input) };
    } catch (e) {
      if (e instanceof ScheduleCycleError) return null;
      throw e;
    }
  }, [debounced]);

  const mutation = useMutation({
    mutationFn: async (form: ProjectFormOutput) => {
      const input = scheduleInputFromForm(form)!;
      return createProject(client, form, computeSchedule(input), nickname);
    },
    onSuccess: ({ shareCode }, form) => {
      // 코드를 바로 저장해 두어 모달에서 창을 닫아도 다시 들어올 수 있게 한다(닉네임 먼저)
      saveNickname(shareCode, nickname.trim());
      setCode(shareCode, 'edit');
      touchRecent(shareCode, { apartmentName: form.apartmentName || null, areaPyeong: form.areaPyeong });
      setCreatedCode(shareCode);
    },
    onError: (_e, form) => notifyError('견적서를 만들지 못했어요', () => mutation.mutate(form)),
  });

  const onInvalid = (errs: FieldErrors<ProjectFormInput>) => {
    const first = FIELD_ORDER.find((f) => errs[f.name]);
    if (!first) return;
    const focus = () => {
      const el = elementFor(first.name);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    };
    if (first.extra) {
      setExtraOpen(true);
      requestAnimationFrame(focus);
    } else {
      focus();
    }
  };

  const nicknameInvalid = () => {
    const msg = nicknameError(nickname);
    setNicknameMsg(msg);
    if (msg) {
      const el = document.querySelector<HTMLElement>('[data-field="creator-nickname"]');
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    }
    return msg !== null;
  };
  const onSubmit = handleSubmit(
    (form) => {
      if (nicknameInvalid()) return;
      mutation.mutate(form);
    },
    (errs) => {
      // 닉네임이 맨 위라 먼저 안내한다
      if (!nicknameInvalid()) onInvalid(errs);
    },
  );
  const submitLabel = mutation.isPending ? '만들고 있어요' : '견적서 만들기';
  const processCount = values.selectedKeys.length + values.customProcesses.length;

  return (
    <FormProvider {...methods}>
      <AppBar title="새 견적서" />
      <form onSubmit={onSubmit} noValidate className="px-4 pt-4 pb-6 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-6">
        <div className="space-y-4">
          <Field
            label="내 닉네임"
            required
            error={nicknameMsg ?? undefined}
            help="수정이력에 이 이름으로 남아요. 이 견적서 안에서 겹치지 않아야 해요."
          >
            {(p) => (
              <Input
                {...p}
                data-field="creator-nickname"
                value={nickname}
                onChange={(e) => {
                  setNicknameValue(e.target.value);
                  setNicknameMsg(null);
                }}
                maxLength={NICKNAME_MAX}
                autoComplete="nickname"
                placeholder="예: 엄마, 동일"
              />
            )}
          </Field>
          <BasicInfoFields />

          <Controller
            control={control}
            name="selectedKeys"
            render={({ field }) => (
              <Field
                label="필요 공정"
                required
                error={errors.selectedKeys?.message ?? errors.customProcesses?.message}
                aside={
                  <span className="text-[13px] text-muted-foreground" aria-live="polite">
                    {processCount}개 선택
                  </span>
                }
              >
                {(p) => (
                  <ProcessPicker
                    id="process-picker"
                    describedBy={p['aria-describedby']}
                    error={errors.selectedKeys?.message}
                    selectedKeys={field.value}
                    customProcesses={values.customProcesses}
                    onChange={(next) => {
                      field.onChange(next.selectedKeys);
                      methods.setValue('customProcesses', next.customProcesses, {
                        shouldValidate: methods.formState.isSubmitted,
                      });
                    }}
                  />
                )}
              </Field>
            )}
          />

          <ExtraInfoSection open={extraOpen} onOpenChange={setExtraOpen} />
        </div>

        <aside
          className="mt-4 space-y-4 lg:sticky lg:top-20 lg:mt-0 lg:self-start"
          aria-label="표준 일정 미리보기"
        >
          {preview ? (
            <SchedulePreview
              schedule={preview.schedule}
              nonWorkingWeekdays={preview.input.nonWorkingWeekdays}
              holidays={preview.input.holidays}
            />
          ) : (
            <p className="hidden rounded-xl border border-dashed px-4 py-6 text-center text-[14px] text-muted-foreground lg:block">
              평형·착공일·공정을 넣으면 표준 일정을 보여 드려요
            </p>
          )}
          <Button type="submit" className="hidden lg:inline-flex" loading={mutation.isPending}>
            {submitLabel}
          </Button>
        </aside>

        <BottomBarSpacer className="h-24" />
        <BottomBar>
          <Button type="submit" loading={mutation.isPending}>
            {submitLabel}
          </Button>
        </BottomBar>
      </form>

      {createdCode && (
        <ShareCodeModal open code={createdCode} onStart={() => navigate('/', { replace: true })} />
      )}
    </FormProvider>
  );
}
