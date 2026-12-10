// 시공 사진 묶기(순수 함수): 장소별 전후 짝, 올린 날짜별 묶음, 표시 문구
import { format } from 'date-fns';

import type { PhotoMeta } from '@/features/photos/api';
import { formatShortDate } from '@/lib/format';
import type { PhotoPhase } from '@/types/database';

export const PHASE_LABELS: Record<PhotoPhase, string> = {
  before: '공사 전',
  during: '공사 중',
  after: '공사 후',
};

export const PHASE_OPTIONS = (['before', 'during', 'after'] as const).map((value) => ({
  value,
  label: PHASE_LABELS[value],
}));

/** 자주 쓰는 장소(이미 쓴 장소는 앞에 붙는다) */
export const PLACE_PRESETS = ['거실', '안방', '작은방', '주방', '욕실1', '욕실2', '현관', '베란다'];

export const PLACE_MAX = 30;
export const PHOTO_MEMO_MAX = 200;
/** 공정 하나에 올릴 수 있는 사진 수(DB 제약과 같음) */
export const MAX_PHOTOS_PER_PROCESS = 60;

/** 같은 장소의 공사 전·후(각각 가장 최근 사진) */
export type PhotoPair = { place: string; before: PhotoMeta | null; after: PhotoMeta | null };

/** 장소별 전후 짝: 공사 전이나 공사 후 사진이 하나라도 있는 장소만, 처음 올린 순서대로 */
export function buildPairs(photos: PhotoMeta[]): PhotoPair[] {
  const byPlace = new Map<string, PhotoPair>();
  const sorted = [...photos].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const p of sorted) {
    if (p.phase === 'during') continue;
    const pair = byPlace.get(p.place) ?? { place: p.place, before: null, after: null };
    pair[p.phase] = p; // 나중에 올린 사진이 덮는다 = 가장 최근
    byPlace.set(p.place, pair);
  }
  return [...byPlace.values()];
}

/** 전후가 모두 있는 짝 */
export const fullPairs = (pairs: PhotoPair[]) =>
  pairs.filter((p): p is { place: string; before: PhotoMeta; after: PhotoMeta } => !!p.before && !!p.after);

/** 올린 날짜(이 기기 기준 날짜)별 묶음, 최신 날짜·최신 사진 먼저 */
export function groupByDay<T extends PhotoMeta>(photos: T[]): { day: string; label: string; photos: T[] }[] {
  const groups = new Map<string, T[]>();
  const sorted = [...photos].sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const p of sorted) {
    const day = format(new Date(p.created_at), 'yyyy-MM-dd');
    groups.set(day, [...(groups.get(day) ?? []), p]);
  }
  return [...groups.entries()].map(([day, list]) => ({
    day,
    label: formatShortDate(new Date(`${day}T00:00:00`)),
    photos: list,
  }));
}

/** "12/14(월) 14:32" */
export const uploadedAt = (createdAt: string) => {
  const d = new Date(createdAt);
  return `${formatShortDate(d)} ${format(d, 'HH:mm')}`;
};

/** "12/14(월)" */
export const uploadedDay = (createdAt: string) => formatShortDate(new Date(createdAt));

/** "12/14(월) 14:32 올림 · 엄마" */
export const uploadedLine = (p: PhotoMeta) =>
  `${uploadedAt(p.created_at)} 올림${p.created_by ? ` · ${p.created_by}` : ''}`;

/** 고를 수 있는 장소: 이미 쓴 장소(많이 쓴 순) + 자주 쓰는 장소 */
export function placeChoices(photos: PhotoMeta[]): string[] {
  const count = new Map<string, number>();
  for (const p of photos) count.set(p.place, (count.get(p.place) ?? 0) + 1);
  const used = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([place]) => place);
  return [...used, ...PLACE_PRESETS.filter((p) => !count.has(p))];
}
