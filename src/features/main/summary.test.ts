import { describe, expect, it } from 'vitest';

import { vectorProject } from '@/test/fixtures';

import { buildProcessViews, summarize } from './summary';

describe('메인 집계 (10장 메인 테스트 벡터)', () => {
  it('철거 1,800,000 + 도배 3,300,000(VAT 별도) + 설비 미선정 → 총액 5,100,000', () => {
    const project = vectorProject();
    const summary = summarize(buildProcessViews(project), project);
    expect(summary).toMatchObject({
      total: 5_100_000,
      vatAdded: 300_000,
      vatExcludedCount: 1,
      selectedCount: 2,
      processCount: 4,
      budgetLeft: null,
      moveInSlack: null,
    });
    // 미선정 = 4 - 2 = 2(설비·입주청소). 견적이 있는데 미선정인 공정은 설비 1개
    const views = buildProcessViews(project);
    expect(views.filter((v) => v.status === 'pending').map((v) => v.process.key)).toEqual(['plumbing']);
    expect(views.filter((v) => v.status === 'none').map((v) => v.process.key)).toEqual(['cleaning']);
  });

  it('예산 잔여/초과, 공사 기간, 입주 여유/초과', () => {
    const project = vectorProject({ budget: 5_000_000, move_in_date: '2027-04-20' });
    const summary = summarize(buildProcessViews(project), project);
    expect(summary.budgetLeft).toBe(-100_000);
    expect(summary.period).toEqual({ start: '2027-03-08', end: '2027-04-15' });
    expect(summary.moveInSlack).toBe(5);
  });

  it('정렬: 표시 일정 시작일 → sort_order, 일정 종류 반영', () => {
    const views = buildProcessViews(vectorProject());
    expect(views.map((v) => [v.process.key, v.schedule.kind, v.schedule.start, v.schedule.end])).toEqual([
      ['demolition', 'confirmed', '2027-03-08', '2027-03-10'],
      ['plumbing', 'default', '2027-03-10', '2027-03-12'],
      ['wallpaper', 'partial', '2027-04-09', '2027-04-12'],
      ['cleaning', 'default', '2027-04-15', '2027-04-15'],
    ]);
  });
});
