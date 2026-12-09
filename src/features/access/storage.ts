// 공유코드 로컬 저장소(4장): 현재 코드(iq.activeCode)와 최근 견적서 목록(iq.recent, 최대 5개)
import { isValidCode, normalizeCode } from '@/lib/shareCode';

export const ACTIVE_CODE_KEY = 'iq.activeCode';
export const RECENT_KEY = 'iq.recent';
export const RECENT_MAX = 5;

export type RecentProject = {
  code: string;
  apartmentName: string | null;
  areaPyeong: number | null;
  lastOpenedAt: string; // ISO 시각
};

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 조용히 무시한다
  }
}

export function getActiveCode(): string | null {
  const code = read(ACTIVE_CODE_KEY);
  return code && isValidCode(code) ? normalizeCode(code) : null;
}

export function setActiveCode(code: string) {
  write(ACTIVE_CODE_KEY, normalizeCode(code));
}

export function clearActiveCode() {
  write(ACTIVE_CODE_KEY, null);
}

function isRecent(value: unknown): value is RecentProject {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.code === 'string' && isValidCode(v.code) && typeof v.lastOpenedAt === 'string';
}

/** 최근 견적서: 마지막 접속 순(최신 먼저), 깨진 항목은 버린다 */
export function getRecent(): RecentProject[] {
  try {
    const parsed: unknown = JSON.parse(read(RECENT_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isRecent)
      .map((r) => ({
        code: normalizeCode(r.code),
        apartmentName: typeof r.apartmentName === 'string' ? r.apartmentName : null,
        areaPyeong: typeof r.areaPyeong === 'number' ? r.areaPyeong : null,
        lastOpenedAt: r.lastOpenedAt,
      }))
      .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt))
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

/** 접속 기록: 맨 앞으로 올리고 최대 5개 유지. 견적서 정보가 있으면 함께 갱신 */
export function touchRecent(
  code: string,
  info: { apartmentName?: string | null; areaPyeong?: number | null } = {},
  now: Date = new Date(),
): RecentProject[] {
  const normalized = normalizeCode(code);
  const current = getRecent();
  const prev = current.find((r) => r.code === normalized);
  const entry: RecentProject = {
    code: normalized,
    apartmentName: info.apartmentName !== undefined ? info.apartmentName : (prev?.apartmentName ?? null),
    areaPyeong: info.areaPyeong !== undefined ? info.areaPyeong : (prev?.areaPyeong ?? null),
    lastOpenedAt: now.toISOString(),
  };
  const next = [entry, ...current.filter((r) => r.code !== normalized)].slice(0, RECENT_MAX);
  write(RECENT_KEY, JSON.stringify(next));
  return next;
}

export function removeRecent(code: string): RecentProject[] {
  const normalized = normalizeCode(code);
  const next = getRecent().filter((r) => r.code !== normalized);
  write(RECENT_KEY, JSON.stringify(next));
  return next;
}
