import { describe, expect, it } from 'vitest';

import { computeWarnings, groupWarnings, type WarningInput } from './warnings';

const p = (over: Partial<WarningInput> & Pick<WarningInput, 'key' | 'start' | 'end'>): WarningInput => ({
  id: over.key,
  name: over.key,
  predKeys: [],
  lagDays: 0,
  kind: 'confirmed',
  ...over,
});

describe('computeWarnings', () => {
  it('직접 선행 공정이 끝나기 전에 시작하면 순서 경고', () => {
    const w = computeWarnings(
      [
        p({ key: 'window', name: '샷시', start: '2026-12-14', end: '2026-12-18' }),
        p({ key: 'carpentry', name: '목공', predKeys: ['window'], start: '2026-12-17', end: '2026-12-23' }),
      ],
      'A',
    );
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ kind: 'order', processId: 'carpentry', otherId: 'window' });
    expect(w[0].message).toBe('샷시(12/18(금) 종료)보다 먼저 시작해요');
  });

  it('양생 기간 중에 시작하면 양생 문구', () => {
    const w = computeWarnings(
      [
        p({ key: 'screed', name: '방통', lagDays: 4, start: '2026-12-14', end: '2026-12-14' }),
        p({ key: 'carpentry', name: '목공', predKeys: ['screed'], start: '2026-12-16', end: '2026-12-18' }),
      ],
      'A',
    );
    expect(w[0].message).toBe('방통 양생(12/18(금)까지) 중에 시작해요');
  });

  it('양생이 끝난 다음 날 시작하면 경고 없음', () => {
    const w = computeWarnings(
      [
        p({ key: 'screed', lagDays: 4, start: '2026-12-14', end: '2026-12-14' }),
        p({ key: 'carpentry', predKeys: ['screed'], start: '2026-12-19', end: '2026-12-21' }),
      ],
      'A',
    );
    expect(w).toEqual([]);
  });

  it('선행의 선행과 날짜가 겹치면 겹침 알림, 표준끼리는 검사하지 않음', () => {
    const items = [
      p({ key: 'paint', name: '도장', start: '2026-12-21', end: '2026-12-22' }),
      p({ key: 'floor_wood', name: '마루', predKeys: ['paint'], start: '2026-12-23', end: '2026-12-24' }),
      p({ key: 'wallpaper', name: '도배', predKeys: ['floor_wood'], start: '2026-12-22', end: '2026-12-23', kind: 'confirmed' }),
    ];
    const w = computeWarnings(items, 'A');
    expect(w.map((x) => `${x.kind}:${x.processId}:${x.otherId}`).sort()).toEqual([
      'order:wallpaper:floor_wood',
      'overlap:wallpaper:paint',
    ]);
    expect(w.find((x) => x.kind === 'overlap')!.message).toBe('도장 일정(12/21(월)~12/22(화))과 겹쳐요');
    const allDefault = computeWarnings(items.map((i) => ({ ...i, kind: 'default' as const })), 'A');
    expect(allDefault).toEqual([]);
  });

  it('없는 선행 공정은 카탈로그를 거슬러 가장 가까운 공정과 비교, 입주청소(*)는 모든 공정', () => {
    const w = computeWarnings(
      [
        p({ key: 'demolition', name: '철거', start: '2026-12-07', end: '2026-12-09' }),
        // 설비가 없으면 전기의 선행은 철거
        p({ key: 'electrical', name: '전기', predKeys: ['plumbing'], start: '2026-12-08', end: '2026-12-09' }),
        p({ key: 'cleaning', name: '입주청소', predKeys: ['*'], start: '2026-12-09', end: '2026-12-09', kind: 'default' }),
      ],
      'A',
    );
    const ids = w.map((x) => `${x.kind}:${x.processId}:${x.otherId}`).sort();
    expect(ids).toEqual(['order:cleaning:demolition', 'order:cleaning:electrical', 'order:electrical:demolition']);
  });

  it('groupWarnings: 공정별로 묶고 순서 경고를 먼저', () => {
    const map = groupWarnings([
      { id: 'b', kind: 'overlap', processId: 'x', otherId: 'y', message: '' },
      { id: 'a', kind: 'order', processId: 'x', otherId: 'z', message: '' },
    ]);
    expect(map.get('x')!.map((w) => w.id)).toEqual(['a', 'b']);
  });
});
