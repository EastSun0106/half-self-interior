// 견적서 데이터 접근(8.2: 화면 컴포넌트는 supabase를 직접 호출하지 않는다)
import type { ProjectClient } from '@/features/access/supabase';
import type { ProjectFormOutput } from '@/features/project/schemas';
import type { ScheduledProcess } from '@/features/timeline/schedule';
import { parseAmount } from '@/lib/format';

/** create_project 의 p_project */
export function toProjectPayload(v: ProjectFormOutput) {
  return {
    apartment_name: v.apartmentName,
    area_pyeong: v.areaPyeong,
    unit_type: v.unitType,
    start_date: v.startDate,
    move_in_date: v.moveInDate,
    budget: v.budget.trim() === '' ? '' : String(parseAmount(v.budget)),
    bathroom_count: v.bathroomCount,
    non_working_weekdays: [...v.nonWorkingWeekdays].sort(),
    holidays: [...v.holidays].sort(),
    finish_order: v.finishOrder,
    memo: v.memo,
  };
}

/** create_project 의 p_processes: 표준 일정 계산 결과 스냅샷(7장) */
export function toProcessPayload(schedule: ScheduledProcess[]) {
  return schedule.map((p) => ({
    key: p.key,
    name: p.name,
    is_custom: p.key.startsWith('custom-'),
    sort_order: p.sortOrder,
    duration_days: p.durationDays,
    pred_keys: p.predKeys,
    lag_days: p.lagDays,
    default_start: p.start,
    default_end: p.end,
  }));
}

export async function createProject(
  client: ProjectClient,
  form: ProjectFormOutput,
  schedule: ScheduledProcess[],
): Promise<{ projectId: string; shareCode: string }> {
  const { data, error } = await client.rpc('create_project', {
    p_project: toProjectPayload(form),
    p_processes: toProcessPayload(schedule),
  });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error('create_project 결과가 비어 있어요');
  return { projectId: row.project_id, shareCode: row.share_code };
}
