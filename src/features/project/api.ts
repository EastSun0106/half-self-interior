// 견적서 데이터 접근(8.2: 화면 컴포넌트는 supabase를 직접 호출하지 않는다)
import type { ProjectClient } from '@/features/access/supabase';
import type { ProjectFormInput, ProjectFormOutput } from '@/features/project/schemas';
import { FILE_META_COLUMNS, type QuoteFileMeta } from '@/features/files/api';
import { PHOTO_META_COLUMNS, type PhotoMeta } from '@/features/photos/api';
import { effectiveHolidays } from '@/features/timeline/koreanHolidays';
import { isCatalogKey, type CatalogKey, type FinishOrder } from '@/features/timeline/catalog';
import {
  computeSchedule,
  type CustomProcessInput,
  type ScheduledProcess,
  type ScheduleInput,
} from '@/features/timeline/schedule';
import { formatNumber, parseAmount } from '@/lib/format';
import type {
  ProcessProgress,
  ProjectProcessRow,
  ProjectRow,
  QuoteItemRow,
  QuoteRow,
} from '@/types/database';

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
    public_holidays: v.publicHolidays,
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
  nickname: string,
): Promise<{ projectId: string; shareCode: string }> {
  // 만든 사람 닉네임 등록 + "견적서 등록" 이력까지 한 트랜잭션(0002)
  const { data, error } = await client.rpc('create_project', {
    p_project: toProjectPayload(form),
    p_processes: toProcessPayload(schedule),
    p_nickname: nickname.trim(),
  });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error('create_project 결과가 비어 있어요');
  return { projectId: row.project_id, shareCode: row.share_code };
}

// ---------------------------------------------------------------------
// 견적서 전체 조회(12장): 데이터가 작으므로 한 번에 가져온다
// ---------------------------------------------------------------------

export type QuoteDetail = QuoteRow & { quote_items: QuoteItemRow[]; quote_files: QuoteFileMeta[] };
export type ProcessDetail = ProjectProcessRow & { quotes: QuoteDetail[]; process_photos: PhotoMeta[] };
export type ProjectDetail = ProjectRow & { project_processes: ProcessDetail[] };

/** 공유코드가 무효(견적서 0건, PGRST116) */
export class InvalidCodeError extends Error {
  constructor() {
    super('공유코드가 더 이상 유효하지 않아요');
    this.name = 'InvalidCodeError';
  }
}

export const PROJECT_SELECT = `*, project_processes(*, quotes!quotes_process_fk(*, quote_items(*), quote_files(${FILE_META_COLUMNS})), process_photos(${PHOTO_META_COLUMNS}))`;

export async function fetchProject(client: ProjectClient): Promise<ProjectDetail> {
  const { data, error } = await client.from('projects').select(PROJECT_SELECT).single();
  if (error) {
    if (error.code === 'PGRST116') throw new InvalidCodeError();
    throw new Error(error.message);
  }
  const project = data as unknown as ProjectDetail;
  // 항목 순서를 고정해 둔다(화면·비교에서 같은 순서)
  for (const p of project.project_processes) {
    p.process_photos = [...(p.process_photos ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (const q of p.quotes) {
      q.quote_items.sort((a, b) => a.sort_order - b.sort_order);
      q.quote_files = [...(q.quote_files ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
    }
  }
  return project;
}

// ---------------------------------------------------------------------
// 표준 일정 재계산(9.6): 저장된 견적서 → 계산 입력 → apply_schedule
// ---------------------------------------------------------------------

/** 저장된 견적서(와 남길 공정)로 표준 일정 계산 입력을 만든다 */
export function scheduleInputFromProject(
  project: ProjectRow,
  processes: Pick<ProjectProcessRow, 'key' | 'name' | 'is_custom' | 'duration_days' | 'pred_keys'>[],
): ScheduleInput {
  return {
    startDate: project.start_date,
    areaPyeong: project.area_pyeong,
    bathroomCount: project.bathroom_count,
    nonWorkingWeekdays: project.non_working_weekdays,
    holidays: effectiveHolidays(project.holidays, project.public_holidays),
    finishOrder: project.finish_order as FinishOrder,
    selectedKeys: processes
      .filter((p) => !p.is_custom && isCatalogKey(p.key))
      .map((p) => p.key as CatalogKey),
    customProcesses: processes
      .filter((p) => p.is_custom)
      .map((p) => ({ key: p.key, name: p.name, days: p.duration_days, preds: [...p.pred_keys] })),
  };
}

/** 계산 결과를 공정 id에 맞춰 apply_schedule로 저장 */
export async function applySchedule(
  client: ProjectClient,
  processes: Pick<ProjectProcessRow, 'id' | 'key'>[],
  schedule: ScheduledProcess[],
) {
  const idByKey = new Map(processes.map((p) => [p.key, p.id]));
  const rows = schedule
    .filter((s) => idByKey.has(s.key))
    .map((s) => ({
      id: idByKey.get(s.key)!,
      sort_order: s.sortOrder,
      duration_days: s.durationDays,
      pred_keys: s.predKeys,
      lag_days: s.lagDays,
      default_start: s.start,
      default_end: s.end,
    }));
  const { error } = await client.rpc('apply_schedule', { p_rows: rows });
  if (error) throw new Error(error.message);
}

/** 공정 삭제(견적도 함께 삭제됨) → 남은 공정으로 표준 일정 재계산 */
export async function deleteProcess(client: ProjectClient, processId: string) {
  // 재계산은 화면 캐시가 아닌 서버의 최신 공정 목록으로(연속 동작·다른 기기 수정 대비)
  const project = await fetchProject(client);
  const { error } = await client.from('project_processes').delete().eq('id', processId);
  if (error) throw new Error(error.message);
  const rest = project.project_processes.filter((p) => p.id !== processId);
  if (rest.length === 0) return;
  await applySchedule(client, rest, computeSchedule(scheduleInputFromProject(project, rest)));
}

/** 공정 진행 상태 저장 */
export async function updateProcessStatus(client: ProjectClient, processId: string, status: ProcessProgress) {
  const { error } = await client.from('project_processes').update({ status }).eq('id', processId);
  if (error) throw new Error(error.message);
}

/** 공정 메모 저장(빈 값이면 null) */
export async function updateProcessMemo(client: ProjectClient, processId: string, memo: string) {
  const { error } = await client
    .from('project_processes')
    .update({ memo: memo.trim() || null })
    .eq('id', processId);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------
// 설정(5.7): 정보 수정·공정 추가/편집 → 재계산(9.6)
// ---------------------------------------------------------------------

/** 저장된 견적서 → 정보 수정 폼 값(공정 목록은 검증을 통과시키려 함께 채운다) */
export function projectToForm(project: ProjectDetail): ProjectFormInput {
  return {
    apartmentName: project.apartment_name ?? '',
    areaPyeong: String(project.area_pyeong),
    unitType: project.unit_type ?? '',
    startDate: project.start_date,
    selectedKeys: project.project_processes
      .filter((p) => !p.is_custom && isCatalogKey(p.key))
      .map((p) => p.key as CatalogKey),
    customProcesses: project.project_processes
      .filter((p) => p.is_custom)
      .map((p) => ({ key: p.key, name: p.name, days: p.duration_days, preds: [...p.pred_keys] })),
    moveInDate: project.move_in_date ?? '',
    budget: project.budget === null ? '' : formatNumber(project.budget),
    bathroomCount: project.bathroom_count,
    nonWorkingWeekdays: [...project.non_working_weekdays],
    holidays: [...project.holidays],
    publicHolidays: project.public_holidays,
    finishOrder: project.finish_order as FinishOrder,
    memo: project.memo ?? '',
  };
}

/** projects update 값(빈 문자열은 null) */
export function toProjectUpdate(v: ProjectFormOutput) {
  const text = (s: string) => (s.trim() === '' ? null : s.trim());
  return {
    apartment_name: text(v.apartmentName),
    area_pyeong: v.areaPyeong,
    unit_type: text(v.unitType),
    start_date: v.startDate,
    move_in_date: v.moveInDate === '' ? null : v.moveInDate,
    budget: v.budget.trim() === '' ? null : parseAmount(v.budget),
    bathroom_count: v.bathroomCount,
    non_working_weekdays: [...v.nonWorkingWeekdays].sort(),
    holidays: [...v.holidays].sort(),
    public_holidays: v.publicHolidays,
    finish_order: v.finishOrder,
    memo: text(v.memo),
  };
}

type ProjectPatch = Partial<ReturnType<typeof toProjectUpdate>>;

/** 표준 일정에 영향을 주는 값이 바뀌었는지(9.6) */
export function affectsSchedule(project: ProjectRow, patch: ProjectPatch): boolean {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  return (
    (patch.start_date !== undefined && patch.start_date !== project.start_date) ||
    (patch.area_pyeong !== undefined && patch.area_pyeong !== project.area_pyeong) ||
    (patch.bathroom_count !== undefined && patch.bathroom_count !== project.bathroom_count) ||
    (patch.finish_order !== undefined && patch.finish_order !== project.finish_order) ||
    (patch.non_working_weekdays !== undefined &&
      !same([...patch.non_working_weekdays].sort(), [...project.non_working_weekdays].sort())) ||
    (patch.holidays !== undefined && !same([...patch.holidays].sort(), [...project.holidays].sort())) ||
    (patch.public_holidays !== undefined && patch.public_holidays !== project.public_holidays)
  );
}

/** 정보·작업 불가일 저장. 일정 영향 값이 바뀌었으면 재계산 후 apply_schedule(견적 날짜는 그대로) */
export async function saveProjectInfo(client: ProjectClient, patch: ProjectPatch) {
  const project = await fetchProject(client);
  const next = { ...project, ...patch } as ProjectDetail;
  const schedule = affectsSchedule(project, patch)
    ? computeSchedule(scheduleInputFromProject(next, project.project_processes))
    : null;
  const { error } = await client.from('projects').update(patch).eq('id', project.id);
  if (error) throw new Error(error.message);
  if (schedule) await applySchedule(client, project.project_processes, schedule);
}

/** 공정 추가: 새 공정 포함 일정을 계산해 새 행은 insert, 기존 행은 apply_schedule */
export async function addProcesses(
  client: ProjectClient,
  add: { selectedKeys: readonly CatalogKey[]; customProcesses: readonly CustomProcessInput[] },
) {
  const project = await fetchProject(client);
  const existing = new Set(project.project_processes.map((p) => p.key));
  const keys = add.selectedKeys.filter((k) => !existing.has(k));
  const customs = add.customProcesses.filter((c) => !existing.has(c.key));
  const base = scheduleInputFromProject(project, project.project_processes);
  const schedule = computeSchedule({
    ...base,
    selectedKeys: [...base.selectedKeys, ...keys],
    customProcesses: [...base.customProcesses, ...customs],
  });
  const newKeys = new Set<string>([...keys, ...customs.map((c) => c.key)]);
  const rows = toProcessPayload(schedule.filter((s) => newKeys.has(s.key))).map((r) => ({
    ...r,
    project_id: project.id,
  }));
  if (rows.length > 0) {
    const { error } = await client.from('project_processes').insert(rows);
    if (error) throw new Error(error.message);
  }
  await applySchedule(client, project.project_processes, schedule);
}

/** 직접 입력 공정의 이름·작업일·선행 공정 수정. 순환이면 저장 전에 ScheduleCycleError */
export async function updateCustomProcess(
  client: ProjectClient,
  processId: string,
  values: { name: string; days: number; preds: string[] },
) {
  const project = await fetchProject(client);
  const processes = project.project_processes.map((p) =>
    p.id === processId
      ? { ...p, name: values.name.trim(), duration_days: values.days, pred_keys: values.preds }
      : p,
  );
  const schedule = computeSchedule(scheduleInputFromProject(project, processes)); // 순환이면 여기서 throw
  const { error } = await client
    .from('project_processes')
    .update({ name: values.name.trim(), duration_days: values.days, pred_keys: values.preds })
    .eq('id', processId);
  if (error) throw new Error(error.message);
  await applySchedule(client, processes, schedule);
}
