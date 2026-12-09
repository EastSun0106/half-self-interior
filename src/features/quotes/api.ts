// 업체 견적 데이터 접근(12장 쓰기 표)
import type { ProjectClient } from '@/features/access/supabase';
import { itemName, type QuoteFormValues } from '@/features/quotes/schemas';
import { parseAmount } from '@/lib/format';

/** save_quote 인자(검증을 통과한 폼 값) */
export function toSaveQuoteArgs(
  form: QuoteFormValues,
  ids: { projectId: string; processId: string; quoteId?: string },
) {
  const date = (v: string) => (v === '' ? null : v);
  return {
    p_quote: {
      id: ids.quoteId ?? null,
      project_id: ids.projectId,
      process_id: ids.processId,
      company_name: form.companyName.trim(),
      worker_name: form.workerName.trim(),
      phone: form.phone.trim(),
      start_date: date(form.startDate),
      end_date: date(form.endDate),
      vat_excluded: form.vatExcluded,
      quote_date: date(form.quoteDate),
      memo: form.memo.trim(),
      select_after_save: form.selectAfterSave,
    },
    p_items: form.items.map((item, i) => ({
      name: itemName(item),
      amount: parseAmount(item.amount) ?? 0,
      is_checked: item.isChecked,
      sort_order: i,
      memo: item.memo.trim(),
    })),
  };
}

export async function saveQuote(
  client: ProjectClient,
  args: ReturnType<typeof toSaveQuoteArgs>,
): Promise<string> {
  const { data, error } = await client.rpc('save_quote', args);
  if (error) throw new Error(error.message);
  return data as string;
}

/** 수정 화면: 서버의 현재 updated_at(동시 수정 감지, 12장). 삭제됐으면 null */
export async function fetchQuoteUpdatedAt(client: ProjectClient, quoteId: string): Promise<string | null> {
  const { data, error } = await client.from('quotes').select('updated_at').eq('id', quoteId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { updated_at: string } | null)?.updated_at ?? null;
}

/** 메인에 표시할 견적 선택/해제 */
export async function setSelectedQuote(client: ProjectClient, processId: string, quoteId: string | null) {
  const { error } = await client
    .from('project_processes')
    .update({ selected_quote_id: quoteId })
    .eq('id', processId);
  if (error) throw new Error(error.message);
}

export async function deleteQuote(client: ProjectClient, quoteId: string) {
  const { error } = await client.from('quotes').delete().eq('id', quoteId);
  if (error) throw new Error(error.message);
}
