// 금액 계산(명세 10장): 업체 견적 금액 = 체크된 항목 합, 부가세 별도면 10%(원 미만 버림) 가산
export type Item = { amount: number; isChecked: boolean };

export type QuoteAmounts = {
  /** 체크된 항목 합(부가세 별도면 공급가) */
  checkedSubtotal: number;
  /** 전체 항목 합 */
  allSubtotal: number;
  /** 부가세(별도일 때만) */
  vat: number;
  /** 최종 금액 */
  total: number;
  checkedCount: number;
};

export function calcQuote(items: Item[], vatExcluded: boolean): QuoteAmounts {
  const checkedSubtotal = items.filter((i) => i.isChecked).reduce((s, i) => s + i.amount, 0);
  const allSubtotal = items.reduce((s, i) => s + i.amount, 0);
  const vat = vatExcluded ? Math.floor(checkedSubtotal / 10) : 0; // 10%, 원 미만 버림
  return {
    checkedSubtotal,
    allSubtotal,
    vat,
    total: checkedSubtotal + vat,
    checkedCount: items.filter((i) => i.isChecked).length,
  };
}
// 메인 총액 = 선택 견적이 있는 공정들의 calcQuote(...).total 합 (main/summary.ts)
