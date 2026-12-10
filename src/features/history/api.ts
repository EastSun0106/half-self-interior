// 수정이력 데이터 접근: 쓰기(저장 직후 한 번에) · 읽기(수정일시 최신순)
import type { ProjectClient } from '@/features/access/supabase';
import type { ChangeEntry } from '@/features/history/diff';
import type { ChangeLogRow } from '@/types/database';

export const HISTORY_LIMIT = 300;

/** 이력 저장. 바뀐 것이 없으면 호출하지 않는다 */
export async function insertChangeLogs(
  client: ProjectClient,
  projectId: string,
  actor: string,
  entries: ChangeEntry[],
) {
  if (entries.length === 0) return;
  const cut = (v: string | null | undefined, max: number) => (v == null ? null : v.slice(0, max));
  const { error } = await client.from('change_logs').insert(
    entries.map((e) => ({
      project_id: projectId,
      actor,
      menu: e.menu,
      action: e.action,
      target: cut(e.target, 100),
      field: cut(e.field, 100),
      old_value: cut(e.oldValue, 1000),
      new_value: cut(e.newValue, 1000),
    })),
  );
  if (error) throw new Error(error.message);
}

export async function fetchChangeLogs(client: ProjectClient): Promise<ChangeLogRow[]> {
  const { data, error } = await client
    .from('change_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT);
  if (error) throw new Error(error.message);
  return (data ?? []) as ChangeLogRow[];
}
