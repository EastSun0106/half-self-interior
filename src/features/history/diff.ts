// 수정이력 만들기: 저장 전 값과 저장할 값을 비교해 "메뉴 · 대상 · 항목 · 구 → 신" 행으로 만든다(순수 함수)
import { quoteAmounts } from '@/features/main/summary';
import { PROGRESS_LABELS } from '@/components/app/ProgressTag';
import type { ProcessProgress } from '@/types/database';
import type { ProcessDetail, ProjectDetail, QuoteDetail } from '@/features/project/api';
import { FINISH_ORDER_OPTIONS, weekdaysLabel } from '@/features/project/projectLabels';
import { calcQuote } from '@/features/quotes/calc';
import { formatMoney, formatPhone } from '@/lib/format';
import type { ChangeAction } from '@/types/database';

export type ChangeEntry = {
  menu: string;
  action: ChangeAction;
  target?: string | null;
  field?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
};

const EMPTY = '없음';
const dateText = (v: string | null | undefined) => (v ? v.replaceAll('-', '.') : EMPTY);
const text = (v: string | null | undefined) => (v && v.trim() !== '' ? v.trim() : EMPTY);
const yesNo = (v: boolean) => (v ? '예' : '아니요');

/** 두 값이 다르면 수정 행 하나 */
function changed(
  base: Omit<ChangeEntry, 'field' | 'oldValue' | 'newValue' | 'action'>,
  field: string,
  before: string,
  after: string,
): ChangeEntry[] {
  return before === after ? [] : [{ ...base, action: '수정', field, oldValue: before, newValue: after }];
}

// ---------------------------------------------------------------------
// 업체 견적
// ---------------------------------------------------------------------

/** save_quote 인자 중 비교에 쓰는 값 */
export type QuoteDraft = {
  company_name: string;
  worker_name: string;
  phone: string;
  start_date: string | null;
  end_date: string | null;
  vat_excluded: boolean;
  quote_date: string | null;
  memo: string;
  items: { name: string; group_name: string | null; amount: number; is_checked: boolean; memo: string }[];
};

const quoteTarget = (processName: string, company: string) => `${processName} · ${company}`;
const itemLabel = (i: { name: string; group_name: string | null }) =>
  i.group_name ? `${i.group_name} · ${i.name}` : i.name;

function draftTotal(d: QuoteDraft) {
  return calcQuote(
    d.items.map((i) => ({ amount: i.amount, isChecked: i.is_checked })),
    d.vat_excluded,
  ).total;
}

/** 견적 요약: "최종 3,465,000원 · 항목 3개" */
export function quoteSummary(quote: QuoteDetail): string {
  return `최종 ${formatMoney(quoteAmounts(quote).total)} · 항목 ${quote.quote_items.length}개`;
}

/** 견적 등록·수정 이력. before가 없으면 등록 1행, 있으면 바뀐 칸·항목마다 1행 */
export function diffQuote(
  processName: string,
  before: QuoteDetail | undefined,
  after: QuoteDraft,
): ChangeEntry[] {
  const menu = '업체 견적';
  if (!before) {
    return [
      {
        menu,
        action: '등록',
        target: quoteTarget(processName, after.company_name),
        newValue: `최종 ${formatMoney(draftTotal(after))} · 항목 ${after.items.length}개`,
      },
    ];
  }

  const base = { menu, target: quoteTarget(processName, after.company_name) };
  const rows: ChangeEntry[] = [
    ...changed(base, '업체명', before.company_name, after.company_name),
    ...changed(base, '시공자명', text(before.worker_name), text(after.worker_name)),
    ...changed(
      base,
      '연락처',
      before.phone ? formatPhone(before.phone) : EMPTY,
      after.phone ? formatPhone(after.phone) : EMPTY,
    ),
    ...changed(base, '착공일', dateText(before.start_date), dateText(after.start_date)),
    ...changed(base, '완공일', dateText(before.end_date), dateText(after.end_date)),
    ...changed(base, '부가세 별도', yesNo(before.vat_excluded), yesNo(after.vat_excluded)),
    ...changed(base, '견적일', dateText(before.quote_date), dateText(after.quote_date)),
    ...changed(base, '메모', text(before.memo), text(after.memo)),
  ];

  // 항목: "묶음 · 이름"이 같은 것끼리 순서대로 짝지어 비교(같은 이름이 여러 번이면 n번째끼리)
  const pool = new Map<string, QuoteDetail['quote_items']>();
  for (const i of before.quote_items) {
    const key = itemLabel(i);
    pool.set(key, [...(pool.get(key) ?? []), i]);
  }
  for (const item of after.items) {
    const key = itemLabel(item);
    const prev = pool.get(key)?.shift();
    if (!prev) {
      rows.push({ ...base, action: '등록', field: `항목 ${key}`, newValue: formatMoney(item.amount) });
      continue;
    }
    rows.push(
      ...changed(base, `항목 ${key} 금액`, formatMoney(prev.amount), formatMoney(item.amount)),
      ...changed(base, `항목 ${key} 포함`, yesNo(prev.is_checked), yesNo(item.is_checked)),
      ...changed(base, `항목 ${key} 메모`, text(prev.memo), text(item.memo)),
    );
  }
  for (const [key, left] of pool) {
    for (const prev of left) {
      rows.push({ ...base, action: '삭제', field: `항목 ${key}`, oldValue: formatMoney(prev.amount) });
    }
  }

  const beforeTotal = quoteAmounts(before).total;
  const afterTotal = draftTotal(after);
  if (rows.length > 0)
    rows.push(...changed(base, '최종 금액', formatMoney(beforeTotal), formatMoney(afterTotal)));
  return rows;
}

export function quoteDeleted(processName: string, quote: QuoteDetail): ChangeEntry[] {
  return [
    {
      menu: '업체 견적',
      action: '삭제',
      target: quoteTarget(processName, quote.company_name),
      oldValue: quoteSummary(quote),
    },
  ];
}

/** 첨부파일 추가·삭제(파일마다 한 줄) */
export function filesChanged(
  processName: string,
  companyName: string,
  added: string[],
  removed: string[],
  memos: { name: string; oldMemo: string | null; memo: string | null }[] = [],
): ChangeEntry[] {
  const target = quoteTarget(processName, companyName);
  return [
    ...memos.map((m) => ({
      menu: '업체 견적',
      action: '수정' as const,
      target,
      field: `첨부파일 메모 · ${m.name}`,
      oldValue: m.oldMemo ?? EMPTY,
      newValue: m.memo ?? EMPTY,
    })),
    ...added.map((name) => ({
      menu: '업체 견적',
      action: '등록' as const,
      target,
      field: '첨부파일',
      newValue: name,
    })),
    ...removed.map((name) => ({
      menu: '업체 견적',
      action: '삭제' as const,
      target,
      field: '첨부파일',
      oldValue: name,
    })),
  ];
}

// ---------------------------------------------------------------------
// 시공 사진
// ---------------------------------------------------------------------

const PHOTO_PHASE: Record<string, string> = { before: '공사 전', during: '공사 중', after: '공사 후' };
const photoTarget = (processName: string, place: string) => `${processName} · ${place}`;

/** 사진 올림: 한 번에 올린 묶음을 한 줄로 */
export function photosAdded(
  processName: string,
  place: string,
  phase: string,
  count: number,
  memo: string | null,
): ChangeEntry[] {
  return [
    {
      menu: '시공 사진',
      action: '등록',
      target: photoTarget(processName, place),
      field: '사진',
      newValue: `${PHOTO_PHASE[phase]} ${count}장${memo ? ` (${memo})` : ''}`,
    },
  ];
}

/** 사진 정보(시점·장소·메모) 수정 */
export function photoEdited(
  processName: string,
  before: { phase: string; place: string; memo: string | null },
  after: { phase: string; place: string; memo: string | null },
): ChangeEntry[] {
  const base = { menu: '시공 사진', target: photoTarget(processName, before.place) };
  return [
    ...changed(base, '시점', PHOTO_PHASE[before.phase], PHOTO_PHASE[after.phase]),
    ...changed(base, '장소', before.place, after.place),
    ...changed(base, '메모', text(before.memo), text(after.memo)),
  ];
}

/** 사진 삭제 */
export function photoDeleted(
  processName: string,
  photo: { phase: string; place: string; created_at: string },
) {
  return [
    {
      menu: '시공 사진',
      action: '삭제' as const,
      target: photoTarget(processName, photo.place),
      field: '사진',
      oldValue: `${PHOTO_PHASE[photo.phase]} 사진 (${dateText(photo.created_at.slice(0, 10))} 올림)`,
    },
  ];
}

/** 메인 표시 견적 선택·해제 */
export function quoteSelected(process: ProcessDetail, quoteId: string | null): ChangeEntry[] {
  const name = (id: string | null) => process.quotes.find((q) => q.id === id)?.company_name ?? EMPTY;
  return changed(
    { menu: '견적 선택', target: process.name },
    '메인 표시 견적',
    name(process.selected_quote_id),
    name(quoteId),
  );
}

// ---------------------------------------------------------------------
// 기본 정보·작업 불가일
// ---------------------------------------------------------------------

type ProjectPatch = Partial<{
  apartment_name: string | null;
  area_pyeong: number;
  unit_type: string | null;
  start_date: string;
  move_in_date: string | null;
  budget: number | null;
  bathroom_count: number;
  non_working_weekdays: number[];
  holidays: string[];
  public_holidays: boolean;
  finish_order: string;
  memo: string | null;
}>;

const FIELD_LABELS: {
  [K in keyof ProjectPatch]-?: [label: string, show: (v: NonNullable<ProjectPatch>[K]) => string];
} = {
  apartment_name: ['아파트명', (v) => text(v)],
  area_pyeong: ['평형', (v) => `${v}평`],
  unit_type: ['타입', (v) => text(v)],
  start_date: ['착공일', (v) => dateText(v)],
  move_in_date: ['입주 예정일', (v) => dateText(v)],
  budget: ['총 예산', (v) => (v === null || v === undefined ? EMPTY : formatMoney(v))],
  bathroom_count: ['욕실 개수', (v) => `${v}개`],
  non_working_weekdays: ['쉬는 요일', (v) => weekdaysLabel(v ?? [])],
  holidays: ['작업 불가일', (v) => (v && v.length > 0 ? [...v].sort().map(dateText).join(', ') : EMPTY)],
  public_holidays: ['공휴일 자동 반영', (v) => (v ? '켜짐' : '꺼짐')],
  finish_order: ['마감 순서', (v) => FINISH_ORDER_OPTIONS.find((o) => o.value === v)?.label ?? text(v)],
  memo: ['메모', (v) => text(v)],
};

/** 기본 정보·작업 불가일 저장 이력 */
export function diffProject(menu: string, project: ProjectDetail, patch: ProjectPatch): ChangeEntry[] {
  const rows: ChangeEntry[] = [];
  for (const key of Object.keys(FIELD_LABELS) as (keyof ProjectPatch)[]) {
    if (!(key in patch)) continue;
    const [label, show] = FIELD_LABELS[key] as [string, (v: unknown) => string];
    rows.push(...changed({ menu }, label, show(project[key]), show(patch[key])));
  }
  return rows;
}

// ---------------------------------------------------------------------
// 공정
// ---------------------------------------------------------------------

export function processesAdded(names: string[]): ChangeEntry[] {
  return names.map((name) => ({ menu: '공정 편집', action: '등록' as const, target: name }));
}

export function processDeleted(process: ProcessDetail): ChangeEntry[] {
  return [
    {
      menu: '공정 편집',
      action: '삭제',
      target: process.name,
      oldValue: process.quotes.length > 0 ? `견적 ${process.quotes.length}건 함께 삭제` : null,
    },
  ];
}

/** 직접 입력 공정 수정(이름·작업일·선행 공정). preds는 공정 key → 이름으로 바꿔 보여 준다 */
export function customProcessEdited(
  process: ProcessDetail,
  values: { name: string; days: number; preds: string[] },
  nameOf: (key: string) => string,
): ChangeEntry[] {
  const base = { menu: '공정 편집', target: values.name.trim() };
  const preds = (keys: readonly string[]) => (keys.length > 0 ? keys.map(nameOf).join(', ') : EMPTY);
  return [
    ...changed(base, '공정명', process.name, values.name.trim()),
    ...changed(base, '작업일', `${process.duration_days}일`, `${values.days}일`),
    ...changed(base, '선행 공정', preds(process.pred_keys), preds(values.preds)),
  ];
}

/** 공정 진행 상태 변경 */
export function processProgressEdited(process: ProcessDetail, next: ProcessProgress): ChangeEntry[] {
  return changed(
    { menu: '공정 진행', target: process.name },
    '진행 상태',
    PROGRESS_LABELS[process.status],
    PROGRESS_LABELS[next],
  );
}

export function processMemoEdited(process: ProcessDetail, memo: string): ChangeEntry[] {
  return changed({ menu: '공정 메모', target: process.name }, '메모', text(process.memo), text(memo));
}
