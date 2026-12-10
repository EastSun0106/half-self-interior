// 업체 견적 폼 검증(11장): Zod 스키마 = DB 제약
import { z } from 'zod';

import { MAX_AMOUNT } from '@/features/project/schemas';
import { CUSTOM_OPTION, selectValueFor } from '@/features/quotes/itemPresets';
import type { QuoteDetail } from '@/features/project/api';
import { isDateString } from '@/lib/dates';
import { formatNumber, formatPhone, parseAmount } from '@/lib/format';

export const QUOTE_MSG = {
  company: '업체명을 입력해 주세요',
  phone: '연락처 형식을 확인해 주세요',
  endBeforeStart: '완공일이 착공일보다 빨라요',
  noItems: '항목을 하나 이상 넣어 주세요',
  pickItem: '항목을 골라 주세요',
  itemName: '항목명을 입력해 주세요',
  amount: '금액을 확인해 주세요',
} as const;

export const PHONE_RE = /^(0\d{1,2}-?\d{3,4}-?\d{4}|1\d{3}-?\d{4})$/;

export const quoteItemSchema = z
  .object({
    /** 셀렉트 값: '' = 항목 선택(미선택), 추천·공통 항목명, CUSTOM_OPTION = 직접 입력 */
    choice: z.string(),
    customName: z.string(),
    /** 콤마 포함 문자열 */
    amount: z.string(),
    isChecked: z.boolean(),
    memo: z.string().max(200, '200자 이내로 입력해 주세요'),
    /** 묶음 이름(욕실1·욕실2…). 묶음이 없으면 '' */
    group: z.string(),
  })
  .superRefine((item, ctx) => {
    if (item.choice === '') ctx.addIssue({ code: 'custom', path: ['choice'], message: QUOTE_MSG.pickItem });
    if (item.choice === CUSTOM_OPTION) {
      const name = item.customName.trim();
      if (name.length < 1 || name.length > 60)
        ctx.addIssue({ code: 'custom', path: ['customName'], message: QUOTE_MSG.itemName });
    }
    const amount = parseAmount(item.amount);
    if (amount === null || amount > MAX_AMOUNT)
      ctx.addIssue({ code: 'custom', path: ['amount'], message: QUOTE_MSG.amount });
  });

export const quoteFormSchema = z
  .object({
    companyName: z.string().trim().min(1, QUOTE_MSG.company).max(40, QUOTE_MSG.company),
    workerName: z.string().trim().max(20, '20자 이내로 입력해 주세요'),
    phone: z
      .string()
      .trim()
      .refine((v) => v === '' || PHONE_RE.test(v), QUOTE_MSG.phone),
    startDate: z.string(),
    endDate: z.string(),
    vatExcluded: z.boolean(),
    quoteDate: z.string(),
    memo: z.string().max(1000, '1000자 이내로 입력해 주세요'),
    items: z.array(quoteItemSchema).min(1, QUOTE_MSG.noItems),
    selectAfterSave: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (isDateString(v.startDate) && isDateString(v.endDate) && v.endDate < v.startDate)
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: QUOTE_MSG.endBeforeStart });
  });

export type QuoteFormValues = z.input<typeof quoteFormSchema>;
export type QuoteItemValues = QuoteFormValues['items'][number];

export const emptyItem = (group = ''): QuoteItemValues => ({
  choice: '',
  customName: '',
  amount: '',
  isChecked: true,
  memo: '',
  group,
});

// ---------------------------------------------------------------------
// 항목 묶음(욕실 견적): 욕실1 · 욕실2 … 욕실n
// ---------------------------------------------------------------------

/** 욕실 공정 key와 묶음 이름 앞부분 */
export const BATHROOM_KEY = 'bathroom';
export const BATHROOM_PREFIX = '욕실';

/** 욕실 개수만큼 기본 묶음 이름 */
export function defaultGroups(prefix: string, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => `${prefix}${i + 1}`);
}

/** 항목에 나오는 묶음 이름(처음 나온 순서, 묶음 없는 항목 제외) */
export function groupOrder(items: Pick<QuoteItemValues, 'group'>[]): string[] {
  return [...new Set(items.map((i) => i.group).filter((g) => g !== ''))];
}

/** 새 묶음 이름: 비어 있는 가장 작은 번호(욕실2를 지웠다면 다시 욕실2) */
export function nextGroupName(prefix: string, existing: readonly string[]): string {
  let n = 1;
  while (existing.includes(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

/** 무언가 입력한 항목인지(복사·삭제 전 확인용) */
export function isFilledItem(item: QuoteItemValues): boolean {
  return item.choice !== '' || item.amount.trim() !== '' || item.memo.trim() !== '';
}

/** to 묶음의 항목을 from 묶음 항목 복사본으로 바꾼다(위치는 to 묶음 자리 그대로) */
export function copyGroupItems(items: QuoteItemValues[], from: string, to: string): QuoteItemValues[] {
  const copies = items.filter((i) => i.group === from).map((i) => ({ ...i, group: to }));
  const at = items.findIndex((i) => i.group === to);
  const rest = items.filter((i) => i.group !== to);
  if (at === -1) return [...rest, ...copies];
  // to 묶음 앞에 있던 항목 수 = 삽입 위치
  const before = items.slice(0, at).filter((i) => i.group !== to).length;
  return [...rest.slice(0, before), ...copies, ...rest.slice(before)];
}

/** 저장 순서: 묶음끼리 모으고(처음 나온 순서) 묶음 없는 항목은 맨 뒤 */
export function orderByGroup<T extends Pick<QuoteItemValues, 'group'>>(items: T[]): T[] {
  const order = groupOrder(items);
  return [
    ...order.flatMap((g) => items.filter((i) => i.group === g)),
    ...items.filter((i) => i.group === ''),
  ];
}

/** 항목의 저장 이름 */
export function itemName(item: Pick<QuoteItemValues, 'choice' | 'customName'>): string {
  return item.choice === CUSTOM_OPTION ? item.customName.trim() : item.choice;
}

/** 신규 견적 기본값. 선택 견적이 없는 공정이면 "메인에 표시" 기본 체크. groups가 있으면 묶음마다 빈 항목 1개 */
export function newQuoteForm(hasSelected: boolean, groups: readonly string[] = []): QuoteFormValues {
  return {
    companyName: '',
    workerName: '',
    phone: '',
    startDate: '',
    endDate: '',
    vatExcluded: false,
    quoteDate: '',
    memo: '',
    items: groups.length > 0 ? groups.map((g) => emptyItem(g)) : [emptyItem()],
    selectAfterSave: !hasSelected,
  };
}

/** 저장된 견적 → 폼 값(selectValueFor로 셀렉트 값 복원) */
export function quoteToForm(quote: QuoteDetail, processKey: string, isSelected: boolean): QuoteFormValues {
  return {
    companyName: quote.company_name,
    workerName: quote.worker_name ?? '',
    phone: quote.phone ? formatPhone(quote.phone) : '',
    startDate: quote.start_date ?? '',
    endDate: quote.end_date ?? '',
    vatExcluded: quote.vat_excluded,
    quoteDate: quote.quote_date ?? '',
    memo: quote.memo ?? '',
    items: quote.quote_items.map((i) => {
      const choice = selectValueFor(i.name, processKey);
      return {
        choice,
        customName: choice === CUSTOM_OPTION ? i.name : '',
        amount: formatNumber(i.amount),
        isChecked: i.is_checked,
        memo: i.memo ?? '',
        group: i.group_name ?? '',
      };
    }),
    selectAfterSave: isSelected,
  };
}
