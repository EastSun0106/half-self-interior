import { describe, expect, it } from 'vitest';

import { CATALOG_KEYS, PROCESS_PRESETS, type CatalogKey } from '@/features/timeline/catalog';
import {
  catalogDuration,
  computeSchedule,
  newCustomKey,
  ScheduleCycleError,
  type ScheduleInput,
} from '@/features/timeline/schedule';

const FULL_REMODEL = PROCESS_PRESETS[0].keys;

const base: ScheduleInput = {
  startDate: '2027-03-08',
  areaPyeong: 32,
  bathroomCount: 2,
  nonWorkingWeekdays: [0, 6],
  holidays: [],
  finishOrder: 'A',
  selectedKeys: FULL_REMODEL,
  customProcesses: [],
};

/** key → [작업일, 시작 MM-DD, 종료 MM-DD] */
function table(input: ScheduleInput) {
  return Object.fromEntries(
    computeSchedule(input).map((p) => [p.key, [p.durationDays, p.start.slice(5), p.end.slice(5)]]),
  );
}

describe('표준 일정 — 9.5 테스트 벡터', () => {
  it('A. 32평 · 욕실 2 · 토·일 제외 · 프리셋 A · 올수리 13개', () => {
    expect(table(base)).toEqual({
      demolition: [2, '03-08', '03-09'],
      plumbing: [3, '03-10', '03-12'],
      window: [2, '03-10', '03-11'],
      electrical: [2, '03-15', '03-16'],
      carpentry: [5, '03-17', '03-23'],
      film: [2, '03-24', '03-25'],
      bathroom: [7, '03-26', '04-05'],
      tile: [2, '03-26', '03-29'],
      floor_wood: [2, '04-06', '04-07'],
      wallpaper: [2, '04-08', '04-09'],
      furniture: [3, '04-12', '04-14'],
      lighting: [1, '04-12', '04-12'],
      cleaning: [1, '04-15', '04-15'],
    });
  });

  it('A-B. 프리셋 B(가구 먼저)', () => {
    const a = table(base);
    const b = table({ ...base, finishOrder: 'B' });
    expect(b.furniture.slice(1)).toEqual(['04-06', '04-08']);
    expect(b.floor_wood.slice(1)).toEqual(['04-09', '04-12']);
    expect(b.wallpaper.slice(1)).toEqual(['04-13', '04-14']);
    expect(b.lighting.slice(1)).toEqual(['04-15', '04-15']);
    expect(b.cleaning.slice(1)).toEqual(['04-16', '04-16']);
    // 그 앞은 A와 동일
    for (const key of [
      'demolition',
      'plumbing',
      'window',
      'electrical',
      'carpentry',
      'film',
      'bathroom',
      'tile',
    ]) {
      expect(b[key]).toEqual(a[key]);
    }
  });

  it('B. 24평 · 일요일만 제외 · 도배·장판·조명·입주청소 + 직접 입력 "탄성코트"(1일)', () => {
    const result = table({
      ...base,
      areaPyeong: 24,
      nonWorkingWeekdays: [0],
      selectedKeys: ['wallpaper', 'floor_vinyl', 'lighting', 'cleaning'],
      customProcesses: [{ key: 'custom-a1b2c3d4', name: '탄성코트', days: 1, preds: ['wallpaper'] }],
    });
    expect(result).toEqual({
      wallpaper: [2, '03-08', '03-09'],
      floor_vinyl: [1, '03-10', '03-10'],
      lighting: [1, '03-10', '03-10'],
      'custom-a1b2c3d4': [1, '03-10', '03-10'],
      cleaning: [1, '03-11', '03-11'],
    });
  });

  it('C. 방통 양생 4일(달력일) 뒤 첫 작업일에 목공', () => {
    const result = table({
      ...base,
      selectedKeys: ['demolition', 'plumbing', 'screed', 'electrical', 'carpentry', 'cleaning'],
    });
    expect(result).toEqual({
      demolition: [2, '03-08', '03-09'],
      plumbing: [3, '03-10', '03-12'],
      screed: [1, '03-15', '03-15'],
      electrical: [2, '03-15', '03-16'],
      carpentry: [5, '03-22', '03-26'],
      cleaning: [1, '03-29', '03-29'],
    });
  });

  it('D. 45평 · 욕실 3 · 일요일만 제외 · 카탈로그 17개 전부', () => {
    const result = table({
      ...base,
      areaPyeong: 45,
      bathroomCount: 3,
      nonWorkingWeekdays: [0],
      selectedKeys: CATALOG_KEYS,
    });
    const days = Object.fromEntries(Object.entries(result).map(([k, v]) => [k, v[0]]));
    expect(days).toEqual({
      demolition: 2,
      plumbing: 4,
      screed: 1,
      window: 2,
      electrical: 2,
      carpentry: 6,
      film: 2,
      bathroom: 9,
      tile: 2,
      paint: 2,
      floor_wood: 2,
      wallpaper: 2,
      floor_vinyl: 1,
      furniture: 4,
      lighting: 1,
      middle_door: 1,
      cleaning: 1,
    });
    expect(result.carpentry.slice(1)).toEqual(['03-20', '03-26']);
    expect(result.furniture.slice(1)).toEqual(['04-17', '04-21']);
    expect(result.cleaning.slice(1)).toEqual(['04-22', '04-22']);
  });

  it('E. 착공일이 쉬는 날 + 작업 불가일', () => {
    const result = table({
      ...base,
      startDate: '2027-03-13',
      holidays: ['2027-03-15'],
      selectedKeys: ['demolition', 'wallpaper'],
    });
    expect(result.demolition.slice(1)).toEqual(['03-16', '03-17']);
    expect(result.wallpaper.slice(1)).toEqual(['03-18', '03-19']);
  });

  it('F. 직접 입력 공정끼리 서로를 기다리면 ScheduleCycleError', () => {
    expect(() =>
      computeSchedule({
        ...base,
        selectedKeys: ['wallpaper'],
        customProcesses: [
          { key: 'custom-xxxxxx', name: 'X', days: 1, preds: ['custom-yyyyyy'] },
          { key: 'custom-yyyyyy', name: 'Y', days: 1, preds: ['custom-xxxxxx'] },
        ],
      }),
    ).toThrow(ScheduleCycleError);
  });
});

describe('표준 일정 — 출력 형식', () => {
  it('sortOrder는 위상 정렬 순서, 입주청소 predKeys는 [*], 양생일 보존', () => {
    const result = computeSchedule({
      ...base,
      selectedKeys: ['plumbing', 'screed', 'cleaning'] as CatalogKey[],
    });
    expect(result.map((p) => p.sortOrder)).toEqual([0, 1, 2]);
    expect(result.at(-1)).toMatchObject({ key: 'cleaning', predKeys: ['*'] });
    expect(result.find((p) => p.key === 'screed')).toMatchObject({ lagDays: 4, predKeys: ['plumbing'] });
  });

  it('프리셋 B는 카탈로그 순서만으로는 처리할 수 없어 위상 정렬로 가구가 마루보다 먼저 온다', () => {
    const keys = computeSchedule({ ...base, finishOrder: 'B' }).map((p) => p.key);
    expect(keys.indexOf('furniture')).toBeLessThan(keys.indexOf('floor_wood'));
  });

  it('직접 입력 공정은 입주청소 바로 앞(동률 시), 선행 공정이 없으면 착공일부터', () => {
    const result = computeSchedule({
      ...base,
      selectedKeys: ['demolition', 'cleaning'],
      customProcesses: [{ key: 'custom-abcdef12', name: '탄성코트', days: 1, preds: ['wallpaper'] }],
    });
    expect(result.map((p) => p.key)).toEqual(['demolition', 'custom-abcdef12', 'cleaning']);
    // 도배 → 마루 → … → 철거까지 거슬러 올라가 철거 뒤에 온다
    expect(result[1].start).toBe('2027-03-10');
  });

  it('욕실 작업일 = 5 + 2×(욕실 수−1), 평형 보정은 반올림·최소 1일', () => {
    expect(catalogDuration('bathroom', 32, 1)).toBe(5);
    expect(catalogDuration('bathroom', 32, 3)).toBe(9);
    expect(catalogDuration('floor_vinyl', 10, 2)).toBe(1);
    expect(catalogDuration('carpentry', 60, 2)).toBe(7);
  });

  it('직접 입력 공정 key는 DB 제약과 맞는다', () => {
    for (let i = 0; i < 50; i += 1) expect(newCustomKey()).toMatch(/^custom-[a-z0-9]{6,12}$/);
  });
});
