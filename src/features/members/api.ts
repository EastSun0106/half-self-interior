// 함께 쓰는 사람(닉네임 · 연결일시) 조회. 수정 가능한 코드로만 읽힌다(RLS)
import type { ProjectClient } from '@/features/access/supabase';
import type { ProjectMemberRow } from '@/types/database';

export type MemberInfo = Pick<ProjectMemberRow, 'id' | 'nickname' | 'created_at'>;

export const membersKey = (code: string | null) => ['members', code] as const;

/** 연결(닉네임을 정한) 순서대로 */
export async function fetchMembers(client: ProjectClient): Promise<MemberInfo[]> {
  const { data, error } = await client
    .from('project_members')
    .select('id, nickname, created_at')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as MemberInfo[];
}
