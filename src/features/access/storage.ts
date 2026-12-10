// 공유코드 로컬 저장소(4장): 현재 코드(iq.activeCode)와 최근 견적서 목록(iq.recent, 최대 5개)
import { isValidCode, normalizeCode } from '@/lib/shareCode';
import type { AccessRole } from '@/types/database';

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

// ---------------------------------------------------------------------
// 코드별 권한·닉네임(이 기기): iq.roles = { 코드: 'edit' | 'view' }, iq.nicknames = { 코드: 닉네임 }
// 권한 표시는 화면용이고, 실제 쓰기 차단은 서버(RLS)가 한다
// ---------------------------------------------------------------------
export const ROLES_KEY = 'iq.roles';
export const NICKNAMES_KEY = 'iq.nicknames';

function readMap(key: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(read(key) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (e): e is [string, string] => typeof e[1] === 'string',
      ),
    );
  } catch {
    return {};
  }
}

function writeMapEntry(key: string, code: string, value: string) {
  write(key, JSON.stringify({ ...readMap(key), [normalizeCode(code)]: value }));
}

/** 저장된 권한. 0002 이전에 저장된 코드는 모두 수정 코드였으므로 기본값 edit */
export function getRole(code: string): AccessRole {
  return readMap(ROLES_KEY)[normalizeCode(code)] === 'view' ? 'view' : 'edit';
}

export function setRole(code: string, role: AccessRole) {
  writeMapEntry(ROLES_KEY, code, role);
}

export function getNickname(code: string): string | null {
  return readMap(NICKNAMES_KEY)[normalizeCode(code)] ?? null;
}

export function setNickname(code: string, nickname: string) {
  writeMapEntry(NICKNAMES_KEY, code, nickname);
}
