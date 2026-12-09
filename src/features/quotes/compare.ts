// 견적 비교(5.5): 최종 금액 오름차순 정렬 + 부가세 때문에 싸 보이는 견적 안내 문구
import { quoteAmounts } from '@/features/main/summary';
import type { QuoteDetail } from '@/features/project/api';
import type { QuoteAmounts } from '@/features/quotes/calc';
import { formatNumber } from '@/lib/format';

export type CompareRow = { quote: QuoteDetail; amounts: QuoteAmounts };

/** 최종 금액 오름차순(같으면 먼저 등록한 순) */
export function compareRows(quotes: QuoteDetail[]): CompareRow[] {
  return quotes
    .map((quote) => ({ quote, amounts: quoteAmounts(quote) }))
    .sort(
      (a, b) => a.amounts.total - b.amounts.total || a.quote.created_at.localeCompare(b.quote.created_at),
    );
}

/**
 * 부가세 별도 견적 중 공급가는 최저 최종 금액보다 낮지만 최종 금액은 더 높은 견적마다 1줄:
 * "○○는 공급가 X원으로 더 낮아 보이지만 부가세를 더하면 Y원 비싸요"
 */
export function vatHints(rows: CompareRow[]): string[] {
  if (rows.length < 2) return [];
  const lowest = rows[0].amounts.total;
  return rows
    .filter((r) => r.quote.vat_excluded && r.amounts.checkedSubtotal < lowest && r.amounts.total > lowest)
    .map(
      (r) =>
        `${r.quote.company_name}는 공급가 ${formatNumber(r.amounts.checkedSubtotal)}원으로 더 낮아 보이지만 부가세를 더하면 ${formatNumber(r.amounts.total - lowest)}원 비싸요`,
    );
}
