import { describe, expect, it } from 'vitest';

import type { PhotoMeta } from '@/features/photos/api';
import { buildPairs, fullPairs, groupByDay, placeChoices, uploadedLine } from '@/features/photos/model';

const photo = (id: string, phase: PhotoMeta['phase'], place: string, created_at: string): PhotoMeta => ({
  id,
  process_id: 'proc-1',
  phase,
  place,
  memo: null,
  mime: 'image/jpeg',
  size: 100,
  width: 10,
  height: 10,
  created_by: '엄마',
  created_at,
});

describe('시공 사진 묶기', () => {
  const photos = [
    photo('b1', 'before', '거실', '2026-12-14T01:00:00Z'),
    photo('b2', 'before', '거실', '2026-12-14T02:00:00Z'),
    photo('d1', 'during', '거실', '2026-12-16T02:00:00Z'),
    photo('a1', 'after', '거실', '2026-12-18T02:00:00Z'),
    photo('b3', 'before', '안방', '2026-12-15T02:00:00Z'),
    photo('d2', 'during', '주방', '2026-12-15T03:00:00Z'),
  ];

  it('장소별로 가장 최근 공사 전·후를 짝짓고, 공사 중만 있는 장소는 뺀다', () => {
    const pairs = buildPairs(photos);
    expect(pairs.map((p) => [p.place, p.before?.id ?? null, p.after?.id ?? null])).toEqual([
      ['거실', 'b2', 'a1'],
      ['안방', 'b3', null],
    ]);
    expect(fullPairs(pairs).map((p) => p.place)).toEqual(['거실']);
  });

  it('올린 날짜별로 최신 날짜부터 묶는다', () => {
    const groups = groupByDay(photos);
    expect(groups.map((g) => [g.day, g.photos.map((p) => p.id)])).toEqual([
      ['2026-12-18', ['a1']],
      ['2026-12-16', ['d1']],
      ['2026-12-15', ['d2', 'b3']],
      ['2026-12-14', ['b2', 'b1']],
    ]);
  });

  it('장소 후보는 많이 쓴 장소가 먼저, 자주 쓰는 장소가 뒤에 중복 없이', () => {
    const choices = placeChoices(photos);
    expect(choices.slice(0, 3)).toEqual(['거실', '안방', '주방']);
    expect(choices.filter((c) => c === '거실')).toHaveLength(1);
    expect(choices).toContain('현관');
  });

  it('올린 날짜·시각과 올린 사람을 함께 보여준다', () => {
    expect(uploadedLine(photos[0])).toMatch(/^\d{1,2}\/\d{1,2}\(.\) \d\d:\d\d 올림 · 엄마$|^\d{4}\//);
  });
});
