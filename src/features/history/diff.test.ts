import { describe, expect, it } from 'vitest';

import { diffProject, diffQuote, quoteSelected, type QuoteDraft } from '@/features/history/diff';
import { makeQuote, vectorProject } from '@/test/fixtures';

const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({
  company_name: '한빛도배',
  worker_name: '',
  phone: '',
  start_date: null,
  end_date: null,
  vat_excluded: false,
  quote_date: null,
  memo: '',
  items: [{ name: '실크벽지', group_name: null, amount: 2_400_000, is_checked: true, memo: '' }],
  ...over,
});

describe('수정이력 만들기', () => {
  it('신규 견적: 등록 1행(대상 = 공정 · 업체명, 요약)', () => {
    expect(diffQuote('도배', undefined, draft())).toEqual([
      {
        menu: '업체 견적',
        action: '등록',
        target: '도배 · 한빛도배',
        newValue: '최종 2,400,000원 · 항목 1개',
      },
    ]);
  });

  it('견적 수정: 바뀐 칸·항목(묶음 포함)마다 구/신 값, 마지막에 최종 금액', () => {
    const before = makeQuote(
      'p',
      [
        ['타일', 1_000_000],
        ['폐기물', 100_000],
      ],
      { company_name: '욕실업체' },
    );
    before.quote_items[0].group_name = '욕실1';
    const rows = diffQuote(
      '욕실',
      before,
      draft({
        company_name: '욕실업체',
        phone: '010-1234-5678',
        items: [
          { name: '타일', group_name: '욕실1', amount: 1_200_000, is_checked: true, memo: '' },
          { name: '타일', group_name: '욕실2', amount: 1_200_000, is_checked: true, memo: '' },
        ],
      }),
    );
    expect(rows).toEqual([
      expect.objectContaining({
        action: '수정',
        field: '연락처',
        oldValue: '없음',
        newValue: '010-1234-5678',
      }),
      expect.objectContaining({
        action: '수정',
        field: '항목 욕실1 · 타일 금액',
        oldValue: '1,000,000원',
        newValue: '1,200,000원',
      }),
      expect.objectContaining({ action: '등록', field: '항목 욕실2 · 타일', newValue: '1,200,000원' }),
      expect.objectContaining({ action: '삭제', field: '항목 폐기물', oldValue: '100,000원' }),
      expect.objectContaining({
        field: '최종 금액',
        oldValue: '1,100,000원',
        newValue: '2,400,000원',
      }),
    ]);
    expect(rows.every((r) => r.target === '욕실 · 욕실업체')).toBe(true);
  });

  it('바뀐 것이 없으면 이력 없음', () => {
    const before = makeQuote('p', [['실크벽지', 2_400_000]], { company_name: '한빛도배' });
    expect(diffQuote('도배', before, draft())).toEqual([]);
  });

  it('기본 정보: 바뀐 칸만, 사람이 읽는 값으로', () => {
    const project = vectorProject();
    expect(
      diffProject('기본 정보', project, {
        area_pyeong: 34,
        budget: 30_000_000,
        non_working_weekdays: [0],
        memo: project.memo,
      }),
    ).toEqual([
      { menu: '기본 정보', action: '수정', field: '평형', oldValue: '32평', newValue: '34평' },
      expect.objectContaining({ field: '총 예산', newValue: '30,000,000원' }),
      { menu: '기본 정보', action: '수정', field: '쉬는 요일', oldValue: '토·일', newValue: '일' },
    ]);
  });

  it('메인 표시 견적 선택·해제', () => {
    const project = vectorProject();
    const wallpaper = project.project_processes.find((p) => p.key === 'wallpaper')!;
    expect(quoteSelected(wallpaper, null)).toEqual([
      {
        menu: '견적 선택',
        action: '수정',
        target: '도배',
        field: '메인 표시 견적',
        oldValue: '한빛도배',
        newValue: '없음',
      },
    ]);
  });
});
