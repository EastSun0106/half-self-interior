// 공유코드 관련 데이터 접근(8.2: 화면 컴포넌트는 supabase를 직접 호출하지 않는다)
import type { ProjectClient } from '@/features/access/supabase';
import { normalizeCode } from '@/lib/shareCode';

/** 네트워크·서버 오류(코드가 없는 경우와 구분해 "연결이 원활하지 않아요"로 안내) */
export class ConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConnectionError';
  }
}

/** 활성 공유코드인지 확인한다. 없는 코드면 false, 통신 실패면 ConnectionError */
export async function verifyShareCode(client: ProjectClient, code: string): Promise<boolean> {
  try {
    const { data, error } = await client.rpc('verify_share_code', { p_code: normalizeCode(code) });
    if (error) throw new ConnectionError(error.message);
    return data === true;
  } catch (e) {
    if (e instanceof ConnectionError) throw e;
    throw new ConnectionError(e instanceof Error ? e.message : String(e));
  }
}
