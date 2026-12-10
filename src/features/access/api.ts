// 공유코드 관련 데이터 접근(8.2: 화면 컴포넌트는 supabase를 직접 호출하지 않는다)
import type { ProjectClient } from '@/features/access/supabase';
import { normalizeCode } from '@/lib/shareCode';
import type { AccessRole } from '@/types/database';

/** 네트워크·서버 오류(코드가 없는 경우와 구분해 "연결이 원활하지 않아요"로 안내) */
export class ConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConnectionError';
  }
}

/** 활성 공유코드의 권한을 확인한다. 없는 코드면 null, 통신 실패면 ConnectionError */
export async function checkShareCode(client: ProjectClient, code: string): Promise<AccessRole | null> {
  try {
    const { data, error } = await client.rpc('share_code_role', { p_code: normalizeCode(code) });
    if (error) throw new ConnectionError(error.message);
    return data === 'edit' || data === 'view' ? data : null;
  } catch (e) {
    if (e instanceof ConnectionError) throw e;
    throw new ConnectionError(e instanceof Error ? e.message : String(e));
  }
}

/** 이미 이 견적서에서 쓰는 닉네임(대소문자 무시) */
export class NicknameTakenError extends Error {
  constructor() {
    super('이미 사용 중인 닉네임이에요');
    this.name = 'NicknameTakenError';
  }
}

export const NICKNAME_MAX = 12;

/** 닉네임 앞뒤 공백 제거 + 길이 확인. 문제가 있으면 안내 문구 */
export function nicknameError(raw: string): string | null {
  const v = raw.trim();
  if (v.length === 0) return '닉네임을 입력해 주세요';
  if (v.length > NICKNAME_MAX) return `${NICKNAME_MAX}자 이내로 입력해 주세요`;
  return null;
}

/** 현재 견적서에 닉네임 등록. 중복이면 NicknameTakenError(DB 고유 제약 23505) */
export async function registerNickname(client: ProjectClient, projectId: string, nickname: string) {
  const { error } = await client
    .from('project_members')
    .insert({ project_id: projectId, nickname: nickname.trim() });
  if (error) {
    if (error.code === '23505') throw new NicknameTakenError();
    throw new Error(error.message);
  }
}

/** 보기 전용 코드(없으면 서버가 새로 발급) */
export async function fetchViewCode(client: ProjectClient): Promise<string> {
  const { data, error } = await client.rpc('get_view_code');
  if (error) throw new Error(error.message);
  return data as string;
}
