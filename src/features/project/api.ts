// 견적서 데이터 접근(8.2: 화면 컴포넌트는 supabase를 직접 호출하지 않는다)
import type { ProjectClient } from '@/features/access/supabase';
import type { ProjectFormOutput } from '@/features/project/schemas';
import type { ScheduledProcess } from '@/features/timeline/schedule';
import { parseAmount } from '@/lib/format';
import type { ProjectProcessRow, ProjectRow, QuoteItemRow, QuoteRow } from '@/types/database';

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

// ---------------------------------------------------------------------
// 견적서 전체 조회(12장): 데이터가 작으므로 한 번에 가져온다
// ---------------------------------------------------------------------

export type QuoteDetail = QuoteRow & { quote_items: QuoteItemRow[] };
export type ProcessDetail = ProjectProcessRow & { quotes: QuoteDetail[] };
export type ProjectDetail = ProjectRow & { project_processes: ProcessDetail[] };

/** 공유코드가 무효(견적서 0건, PGRST116) */
export class InvalidCodeError extends Error {
  constructor() {
    super('공유코드가 더 이상 유효하지 않아요');
    this.name = 'InvalidCodeError';
  }
}

export const PROJECT_SELECT = '*, project_processes(*, quotes!quotes_process_fk(*, quote_items(*)))';

export async function fetchProject(client: ProjectClient): Promise<ProjectDetail> {
  const { data, error } = await client.from('projects').select(PROJECT_SELECT).single();
  if (error) {
    if (error.code === 'PGRST116') throw new InvalidCodeError();
    throw new Error(error.message);
  }
  const project = data as unknown as ProjectDetail;
  // 항목 순서를 고정해 둔다(화면·비교에서 같은 순서)
  for (const p of project.project_processes) {
    for (const q of p.quotes) q.quote_items.sort((a, b) => a.sort_order - b.sort_order);
  }
  return project;
}
