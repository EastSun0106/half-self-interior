import { describe, expect, it } from 'vitest';

import { calcQuote } from './calc';

const items = [
  { amount: 2_400_000, isChecked: true },
  { amount: 600_000, isChecked: true },
  { amount: 150_000, isChecked: false },
];

describe('calcQuote (10장 테스트 벡터)', () => {
  it('VAT 포함 → 체크 3,000,000 · 전체 3,150,000 · 최종 3,000,000', () => {
    expect(calcQuote(items, false)).toEqual({
      checkedSubtotal: 3_000_000,
      allSubtotal: 3_150_000,
      vat: 0,
      total: 3_000_000,
      checkedCount: 2,
    });
  });
  it('같은 항목, VAT 별도 → 부가세 300,000 · 최종 3,300,000', () => {
    expect(calcQuote(items, true)).toMatchObject({ vat: 300_000, total: 3_300_000 });
  });
  it('[1,234,567✓], VAT 별도 → 부가세 123,456 · 최종 1,358,023', () => {
    expect(calcQuote([{ amount: 1_234_567, isChecked: true }], true)).toMatchObject({
      vat: 123_456,
      total: 1_358_023,
    });
  });
  it('체크 0개 → 최종 0', () => {
    expect(calcQuote([{ amount: 5000, isChecked: false }], true)).toMatchObject({
      total: 0,
      checkedCount: 0,
    });
  });
});
