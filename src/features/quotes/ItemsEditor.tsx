import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, MoreVertical, Plus, StickyNote, Trash2 } from 'lucide-react';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { inputClass } from '@/components/ui/input';
import { CUSTOM_OPTION } from '@/features/quotes/itemPresets';
import { ItemSelect } from '@/features/quotes/ItemSelect';
import { emptyItem, type QuoteFormValues } from '@/features/quotes/schemas';
import { formatMoney, formatNumber, parseAmount } from '@/lib/format';
import { cn } from '@/lib/utils';

type ItemsEditorProps = { processKey: string; processName: string };

/** 금액 입력: 숫자만 받고 입력 중 콤마 */
function formatAmountInput(raw: string) {
  const digits = raw
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 11);
  return digits === '' ? '' : formatNumber(Number(digits));
}

/** 견적 항목 편집(5.6 6번): 셀렉트(추천·공통·직접 입력) · 금액 · 체크 · 더보기(이동·메모·삭제) */
export function ItemsEditor({ processKey, processName }: ItemsEditorProps) {
  const { control, register, setValue, getValues, formState } = useFormContext<QuoteFormValues>();
  const { fields, append, remove, move } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });
  const [memoOpen, setMemoOpen] = useState<Record<string, boolean>>({});
  // 새 행·직접 입력 전환 후 포커스할 대상
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingFocus.current) return;
    document.getElementById(pendingFocus.current)?.focus();
    pendingFocus.current = null;
  });

  const allChecked = items.length > 0 && items.every((i) => i.isChecked);
  const all = items.reduce((s, i) => s + (parseAmount(i.amount) ?? 0), 0);
  const unchecked = items.filter((i) => !i.isChecked).length;
  const listError = formState.errors.items?.root?.message ?? formState.errors.items?.message;

  const addRow = () => {
    pendingFocus.current = `item-${fields.length}-choice`;
    append(emptyItem(), { shouldFocus: false });
  };

  return (
    <section aria-labelledby="items-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="items-title" className="text-[17px] font-semibold">
          견적 항목
        </h2>
        <Button
          type="button"
          variant="text"
          onClick={() =>
            getValues('items').forEach((_, i) =>
              setValue(`items.${i}.isChecked`, !allChecked, { shouldDirty: true }),
            )
          }
        >
          {allChecked ? '전체 해제' : '전체 선택'}
        </Button>
      </div>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        {processName}에 자주 쓰는 항목을 골라요. 목록에 없으면 "직접 입력"을 고르세요.
      </p>

      <div
        className="item-row mt-2 border-b !py-1 text-[12px] text-muted-foreground [&>*]:!min-h-0"
        aria-hidden
      >
        <span className="text-center">포함</span>
        <span>항목명</span>
        <span className="text-right">금액(원)</span>
        <span />
      </div>

      <ul aria-label="견적 항목 목록">
        {fields.map((field, index) => {
          const item = items[index] ?? field;
          const err = formState.errors.items?.[index];
          const isCustom = item.choice === CUSTOM_OPTION;
          const showMemo = memoOpen[field.id] || item.memo !== '';
          const label =
            item.choice === ''
              ? `${index + 1}번째 항목`
              : isCustom
                ? item.customName || '직접 입력'
                : item.choice;
          return (
            <li key={field.id} className="border-b last:border-b-0">
              <div className="item-row" data-checked={item.isChecked}>
                <Controller
                  control={control}
                  name={`items.${index}.isChecked`}
                  render={({ field: f }) => (
                    <label className="flex cursor-pointer items-center justify-center">
                      <Checkbox
                        checked={f.value}
                        onCheckedChange={(v) => f.onChange(v === true)}
                        aria-label={`${label} 포함`}
                      />
                    </label>
                  )}
                />
                <div className="min-w-0">
                  <Controller
                    control={control}
                    name={`items.${index}.choice`}
                    render={({ field: f }) => (
                      <ItemSelect
                        processKey={processKey}
                        processName={processName}
                        id={`item-${index}-choice`}
                        name={f.name}
                        ref={f.ref}
                        value={f.value}
                        onBlur={f.onBlur}
                        onChange={(e) => {
                          const next = e.target.value;
                          f.onChange(next);
                          // 다른 옵션으로 바꾸면 입력하던 값은 버린다
                          setValue(`items.${index}.customName`, '');
                          if (next === CUSTOM_OPTION) pendingFocus.current = `item-${index}-custom`;
                        }}
                        aria-label={`${index + 1}번째 항목`}
                        aria-invalid={err?.choice ? true : undefined}
                        className="w-full"
                      />
                    )}
                  />
                  {isCustom && (
                    <CustomNameInput
                      id={`item-${index}-custom`}
                      invalid={Boolean(err?.customName)}
                      {...register(`items.${index}.customName`)}
                    />
                  )}
                  {(err?.choice || err?.customName || err?.amount) && (
                    <p className="mt-1 text-[12px] text-destructive">
                      {err.choice?.message ?? err.customName?.message ?? err.amount?.message}
                    </p>
                  )}
                </div>
                <Controller
                  control={control}
                  name={`items.${index}.amount`}
                  render={({ field: f }) => (
                    <input
                      ref={f.ref}
                      name={f.name}
                      value={f.value}
                      onBlur={f.onBlur}
                      onChange={(e) => f.onChange(formatAmountInput(e.target.value))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          if (index === fields.length - 1) addRow();
                        }
                      }}
                      inputMode="numeric"
                      enterKeyHint={index === fields.length - 1 ? 'enter' : 'next'}
                      placeholder="0"
                      aria-label={`${label} 금액`}
                      aria-invalid={err?.amount ? true : undefined}
                      className={cn(
                        inputClass, // 왼쪽 항목 셀렉트(.select, h-11)와 높이를 맞춘다
                        'item-amount money h-11 w-full px-2 text-right',
                      )}
                    />
                  )}
                />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="icon" className="size-9" aria-label={`${label} 더보기`}>
                      <MoreVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled={index === 0} onSelect={() => move(index, index - 1)}>
                      <ArrowUp aria-hidden /> 위로 이동
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={index === fields.length - 1}
                      onSelect={() => move(index, index + 1)}
                    >
                      <ArrowDown aria-hidden /> 아래로 이동
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        pendingFocus.current = `item-${index}-memo`;
                        setMemoOpen((m) => ({ ...m, [field.id]: true }));
                      }}
                    >
                      <StickyNote aria-hidden /> 메모
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => remove(index)}>
                      <Trash2 aria-hidden /> 삭제
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {showMemo && (
                <div className="pb-2 pl-[52px] pr-11">
                  <input
                    id={`item-${index}-memo`}
                    {...register(`items.${index}.memo`)}
                    maxLength={200}
                    placeholder="항목 메모 (예: 안방)"
                    aria-label={`${label} 메모`}
                    className={cn(inputClass, 'h-10 text-[14px]')}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mt-2 text-[13px] text-muted-foreground">
        전체 항목 합계 <span className="money">{formatMoney(all)}</span>
        {unchecked > 0 && ` (체크 안 한 ${unchecked}개 포함)`}
      </p>
      {listError && (
        <p role="alert" className="mt-1 text-[13px] text-destructive">
          {listError}
        </p>
      )}
      <Button type="button" variant="outline" className="mt-3 w-full border-dashed" onClick={addRow}>
        <Plus className="size-4" aria-hidden />
        항목 추가
      </Button>
    </section>
  );
}

/** 직접 입력 항목명: 길면 포커스 시 2줄로 늘어나는 Textarea(줄바꿈은 막음) */
function CustomNameInput({ invalid, ...props }: React.ComponentProps<'textarea'> & { invalid: boolean }) {
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const [long, setLong] = useState(false);
  const measure = () => {
    const el = ref.current;
    if (el) setLong(el.value.length > 0 && el.scrollHeight > el.clientHeight + 2);
  };
  const { ref: formRef, onBlur, onChange, ...rest } = props;
  return (
    <textarea
      {...rest}
      ref={(el) => {
        ref.current = el;
        if (typeof formRef === 'function') formRef(el);
      }}
      rows={focused && long ? 2 : 1}
      maxLength={60}
      placeholder="항목명 입력"
      aria-label="항목명"
      aria-invalid={invalid || undefined}
      onFocus={() => {
        setFocused(true);
        measure();
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      onChange={(e) => {
        onChange?.(e);
        measure();
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      className={cn(
        inputClass,
        'item-name mt-1.5 h-auto min-h-11 resize-none overflow-hidden border-primary py-2.5 leading-snug ring-1 ring-primary',
      )}
    />
  );
}
