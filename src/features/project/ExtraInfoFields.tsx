import { useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';

import { CheckboxField } from '@/components/app/CheckboxField';
import { Chip } from '@/components/app/Chip';
import { Field } from '@/components/app/Field';
import { Segmented } from '@/components/app/Segmented';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { defaultProjectForm, type ProjectFormInput } from '@/features/project/schemas';
import { HOLIDAY_DATA_LAST_YEAR } from '@/features/timeline/koreanHolidays';
import { isDateString, parseDate, WEEKDAY_LABELS } from '@/lib/dates';
import { formatNumber, formatShortDate, parseAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import { FINISH_ORDER_OPTIONS, WEEKDAY_ORDER, weekdaysLabel } from '@/features/project/projectLabels';

/** 접힌 헤더 오른쪽 요약: 값이 하나라도 바뀌었으면 값을, 아니면 항목 이름을 보여 준다 */
function summaryOf(v: ProjectFormInput): string {
  const changed =
    v.moveInDate !== '' ||
    v.budget !== '' ||
    v.bathroomCount !== defaultProjectForm.bathroomCount ||
    v.holidays.length > 0 ||
    !v.publicHolidays ||
    weekdaysLabel(v.nonWorkingWeekdays) !== weekdaysLabel(defaultProjectForm.nonWorkingWeekdays) ||
    v.finishOrder !== 'A' ||
    v.memo !== '';
  if (!changed) return '입주일·예산·욕실·작업 불가일';
  const parts: string[] = [];
  const moveIn = parseDate(v.moveInDate);
  if (moveIn) parts.push(`입주 ${formatShortDate(moveIn)}`);
  const budget = parseAmount(v.budget);
  if (budget !== null) parts.push(`예산 ${formatNumber(Math.floor(budget / 10_000))}만원`);
  parts.push(`욕실 ${v.bathroomCount}`);
  parts.push(weekdaysLabel(v.nonWorkingWeekdays) + (v.holidays.length ? ` 외 ${v.holidays.length}일` : ''));
  return parts.join(' · ');
}

/** 5.3.1 추가 정보(선택): 기본 접힘. 오류 필드로 이동할 때 펼치도록 열림 상태는 부모가 가진다 */
export function ExtraInfoSection({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const values = useWatch<ProjectFormInput>() as ProjectFormInput;

  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="rounded-xl border bg-card">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="press-row flex min-h-14 w-full items-center gap-2 px-4 py-3 text-left outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="shrink-0 text-[15px] font-semibold">추가 정보(선택)</span>
          <span className="min-w-0 flex-1 truncate text-right text-[13px] text-muted-foreground">
            {summaryOf(values)}
          </span>
          <ChevronDown
            className={cn('size-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        <div className="space-y-4 border-t px-4 pt-4 pb-4">
          <ExtraInfoFields />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** 추가 정보 필드(설정의 기본 정보 수정에서도 재사용) */
export function ExtraInfoFields() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ProjectFormInput>();

  return (
    <>
      <Field label="입주 예정일" error={errors.moveInDate?.message}>
        {(p) => <Input {...p} type="date" {...register('moveInDate')} />}
      </Field>

      <Controller
        control={control}
        name="budget"
        render={({ field }) => (
          <Field label="총 예산" error={errors.budget?.message}>
            {(p) => (
              <div className="relative">
                <Input
                  {...p}
                  inputMode="numeric"
                  placeholder="예: 30,000,000"
                  className="pr-10"
                  value={field.value}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  onChange={(e) => {
                    const amount = parseAmount(e.target.value);
                    field.onChange(amount === null ? '' : formatNumber(amount));
                  }}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
                  원
                </span>
              </div>
            )}
          </Field>
        )}
      />

      <Controller
        control={control}
        name="bathroomCount"
        render={({ field }) => (
          <div>
            <span className="mb-1.5 block text-[14px] font-medium" id="bathroom-label">
              욕실 개수
            </span>
            <div
              className="inline-flex items-center gap-1 rounded-md border border-input bg-card"
              role="group"
              aria-labelledby="bathroom-label"
            >
              <Button
                type="button"
                variant="icon"
                aria-label="욕실 하나 줄이기"
                disabled={field.value <= 0}
                onClick={() => field.onChange(field.value - 1)}
              >
                <Minus className="size-4" />
              </Button>
              <output className="money w-8 text-center text-[16px] font-semibold" aria-live="polite">
                {field.value}
              </output>
              <Button
                type="button"
                variant="icon"
                aria-label="욕실 하나 늘리기"
                disabled={field.value >= 5}
                onClick={() => field.onChange(field.value + 1)}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </div>
        )}
      />

      <WorkdayFields />

      <Controller
        control={control}
        name="finishOrder"
        render={({ field }) => (
          <div>
            <span className="mb-1.5 block text-[14px] font-medium">마감 순서</span>
            <Segmented
              ariaLabel="마감 순서"
              value={field.value}
              onValueChange={field.onChange}
              options={FINISH_ORDER_OPTIONS}
            />
          </div>
        )}
      />

      <Field label="메모" error={errors.memo?.message}>
        {(p) => <Textarea {...p} {...register('memo')} placeholder="공사 관련 메모를 남겨 주세요" />}
      </Field>
    </>
  );
}

/** 작업 불가 요일·작업 불가일(5.3.1, 설정의 작업 불가일 시트에서도 사용) */
export function WorkdayFields() {
  const {
    control,
    formState: { errors },
  } = useFormContext<ProjectFormInput>();
  const [holidayDraft, setHolidayDraft] = useState('');

  return (
    <>
      <Controller
        control={control}
        name="nonWorkingWeekdays"
        render={({ field }) => (
          <div>
            <span className="mb-1.5 block text-[14px] font-medium">작업 불가 요일</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="작업 불가 요일">
              {WEEKDAY_ORDER.map((d) => {
                const on = field.value.includes(d);
                return (
                  <Chip
                    key={d}
                    pressed={on}
                    className="w-11 justify-center px-0"
                    onClick={() =>
                      field.onChange(on ? field.value.filter((x) => x !== d) : [...field.value, d])
                    }
                  >
                    {WEEKDAY_LABELS[d]}
                  </Chip>
                );
              })}
            </div>
            {errors.nonWorkingWeekdays && (
              <p role="alert" className="mt-1 text-[13px] text-destructive">
                {errors.nonWorkingWeekdays.message}
              </p>
            )}
          </div>
        )}
      />

      <Controller
        control={control}
        name="publicHolidays"
        render={({ field }) => (
          <CheckboxField
            checked={field.value}
            onCheckedChange={field.onChange}
            label="공휴일 자동 반영"
            description={`설·추석·대체공휴일 등 법정 공휴일은 작업하지 않는 날로 계산해요(${HOLIDAY_DATA_LAST_YEAR}년까지)`}
          />
        )}
      />

      <Controller
        control={control}
        name="holidays"
        render={({ field }) => (
          <div>
            <label htmlFor="holiday-draft" className="mb-1.5 block text-[14px] font-medium">
              작업 불가일
            </label>
            <div className="flex gap-2">
              <Input
                id="holiday-draft"
                type="date"
                value={holidayDraft}
                onChange={(e) => setHolidayDraft(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                className="h-12 shrink-0"
                disabled={!isDateString(holidayDraft) || field.value.includes(holidayDraft)}
                onClick={() => {
                  field.onChange([...field.value, holidayDraft].sort());
                  setHolidayDraft('');
                }}
              >
                추가
              </Button>
            </div>
            {field.value.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2" aria-label="작업 불가일 목록">
                {field.value.map((d) => {
                  const label = formatShortDate(parseDate(d)!);
                  return (
                    <Chip
                      key={d}
                      onRemove={() => field.onChange(field.value.filter((x) => x !== d))}
                      removeLabel={`${label} 삭제`}
                    >
                      {label}
                    </Chip>
                  );
                })}
              </div>
            )}
          </div>
        )}
      />
    </>
  );
}
