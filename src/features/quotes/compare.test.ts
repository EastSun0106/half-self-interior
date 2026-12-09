import { describe, expect, it } from 'vitest';

import { makeQuote } from '@/test/fixtures';

import { compareRows, vatHints } from './compare';

describe('견적 비교 (5.5)', () => {
  const a = makeQuote('p', [['도배', 3_200_000]], {
    company_name: 'A도배',
    created_at: '2026-12-01T00:00:00Z',
  });
  const b = makeQuote('p', [['도배', 3_000_000]], {
    company_name: 'B도배',
    vat_excluded: true,
    created_at: '2026-12-02T00:00:00Z',
  });
  const c = makeQuote('p', [['도배', 3_100_000]], {
    company_name: 'C도배',
    created_at: '2026-12-03T00:00:00Z',
  });

  it('최종 금액 오름차순: C 3,100,000 · A 3,200,000 · B 3,300,000', () => {
    expect(compareRows([a, b, c]).map((r) => [r.quote.company_name, r.amounts.total])).toEqual([
      ['C도배', 3_100_000],
      ['A도배', 3_200_000],
      ['B도배', 3_300_000],
    ]);
  });

  it('공급가는 최저보다 낮지만 최종이 더 높은 부가세 별도 견적 안내', () => {
    expect(vatHints(compareRows([a, b, c]))).toEqual([
      'B도배는 공급가 3,000,000원으로 더 낮아 보이지만 부가세를 더하면 200,000원 비싸요',
    ]);
  });

  it('공급가가 최저보다 높으면 안내 없음, 1건이면 없음', () => {
    const d = makeQuote('p', [['도배', 3_150_000]], { company_name: 'D', vat_excluded: true });
    expect(vatHints(compareRows([c, d]))).toEqual([]);
    expect(vatHints(compareRows([b]))).toEqual([]);
  });
});
