import { describe, expect, it } from 'vitest';

import { CATALOG_KEYS } from '@/features/timeline/catalog';

import { COMMON_ITEMS, CUSTOM_OPTION, ITEM_PRESETS, itemOptionGroups, selectValueFor } from './itemPresets';

describe('견적 항목 추천 목록 (5.6.1 테스트 벡터)', () => {
  it('도배 → 그룹 2개(추천 6개, 공통 7개)', () => {
    const groups = itemOptionGroups('wallpaper', '도배');
    expect(groups.map((g) => [g.label, g.options.length])).toEqual([
      ['도배 추천 항목', 6],
      ['공통', 7],
    ]);
  });
  it('직접 입력 공정 → 공통 1개 그룹', () => {
    expect(itemOptionGroups('custom-a1b2c3d4', '탄성코트').map((g) => g.label)).toEqual(['공통']);
  });
  it('selectValueFor', () => {
    expect(selectValueFor('실크벽지', 'wallpaper')).toBe('실크벽지');
    expect(selectValueFor('걸레받이 철거(거실)', 'wallpaper')).toBe(CUSTOM_OPTION);
    expect(selectValueFor('자재비', 'custom-x')).toBe('자재비');
  });
  it('키는 카탈로그 17개와 같고, 공정 안·공통과 중복이 없다', () => {
    expect(Object.keys(ITEM_PRESETS).sort()).toEqual([...CATALOG_KEYS].sort());
    for (const items of Object.values(ITEM_PRESETS)) {
      expect(new Set(items).size).toBe(items.length);
      for (const c of COMMON_ITEMS) expect(items).not.toContain(c);
    }
  });
});
