import { describe, expect, it, vi } from 'vitest';

import {
  type ProjectDetail,
  addProcesses,
  affectsSchedule,
  projectToForm,
  saveProjectInfo,
  toProjectUpdate,
  updateCustomProcess,
} from '@/features/project/api';
import { projectFormSchema } from '@/features/project/schemas';
import { ScheduleCycleError } from '@/features/timeline/schedule';
import { makeProcess, vectorProject } from '@/test/fixtures';
import { createFakeClientFactory } from '@/test/renderApp';

/** 가짜 클라이언트: 조회하면 project를 돌려준다(쓰기 전 최신 데이터 재조회) */
function fakeClient(project: ProjectDetail = vectorProject()) {
  const writes = vi.fn();
  const rpc = vi.fn().mockResolvedValue({ data: 0, error: null });
  const { factory } = createFakeClientFactory({ writes, rpc, project });
  return { client: factory('NP23UUWZ'), writes, rpc };
}
type Row = { id: string; default_start: string; default_end: string; duration_days: number };
const applied = (rpc: ReturnType<typeof vi.fn>) =>
  rpc.mock.calls.find((c) => c[0] === 'apply_schedule')?.[1].p_rows as Row[];

describe('설정 저장값', () => {
  it('저장된 견적서 → 폼 → 저장값이 원래 값과 같다', () => {
    const project = vectorProject({ budget: 30_000_000, move_in_date: '2027-04-20', memo: '메모' });
    const parsed = projectFormSchema.parse(projectToForm(project));
    expect(toProjectUpdate(parsed)).toEqual({
      apartment_name: '한빛아파트',
      area_pyeong: 32,
      unit_type: '84A',
      start_date: '2027-03-08',
      move_in_date: '2027-04-20',
      budget: 30_000_000,
      bathroom_count: 2,
      non_working_weekdays: [0, 6],
      holidays: [],
      public_holidays: false,
      finish_order: 'A',
      memo: '메모',
    });
  });

  it('일정 영향 판단(9.6): 착공일·평형·욕실·작업 불가일·마감 순서만', () => {
    const p = vectorProject();
    expect(affectsSchedule(p, { start_date: '2027-03-15' })).toBe(true);
    expect(affectsSchedule(p, { area_pyeong: 40 })).toBe(true);
    expect(affectsSchedule(p, { bathroom_count: 1 })).toBe(true);
    expect(affectsSchedule(p, { holidays: ['2027-03-09'] })).toBe(true);
    expect(affectsSchedule(p, { non_working_weekdays: [6, 0] })).toBe(false); // 순서만 다름
    expect(affectsSchedule(p, { finish_order: 'B' })).toBe(true);
    expect(affectsSchedule(p, { public_holidays: true })).toBe(true);
    expect(affectsSchedule(p, { public_holidays: false })).toBe(false);
    expect(
      affectsSchedule(p, { memo: '바뀜', budget: 1, apartment_name: 'x', move_in_date: '2027-05-01' }),
    ).toBe(false);
  });
});

describe('재계산(M6: 착공일 변경 시 표준 일정만 바뀌고 견적 날짜는 유지)', () => {
  it('착공일 변경 → projects update + apply_schedule, 견적은 건드리지 않음', async () => {
    const project = vectorProject();
    const { client, writes, rpc } = fakeClient(project);
    await saveProjectInfo(client, { start_date: '2027-03-15' });
    expect(writes).toHaveBeenCalledWith('projects', 'update', { start_date: '2027-03-15' });
    expect(writes.mock.calls.some((c) => c[0] === 'quotes' || c[0] === 'quote_items')).toBe(false);
    const rows = applied(rpc);
    expect(rows).toHaveLength(4);
    // 철거는 새 착공일(월)부터
    expect(rows.find((r) => r.id === 'proc-demolition')).toMatchObject({ default_start: '2027-03-15' });
    // 선택 견적의 날짜(3/8~3/10)는 그대로
    expect(project.project_processes[0].quotes[0]).toMatchObject({
      start_date: '2027-03-08',
      end_date: '2027-03-10',
    });
  });

  it('메모만 바꾸면 재계산하지 않는다', async () => {
    const { client, rpc } = fakeClient();
    await saveProjectInfo(client, { memo: '새 메모' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('공정 추가: 새 공정은 insert(계산값 포함), 기존 공정은 apply_schedule', async () => {
    const { client, writes, rpc } = fakeClient();
    await addProcesses(client, {
      selectedKeys: ['electrical'],
      customProcesses: [{ key: 'custom-abc123', name: '탄성코트', days: 1, preds: ['wallpaper'] }],
    });
    const insert = writes.mock.calls.find((c) => c[0] === 'project_processes' && c[1] === 'insert')![2];
    expect(insert.map((r: { key: string }) => r.key).sort()).toEqual(['custom-abc123', 'electrical']);
    expect(insert[0]).toMatchObject({ project_id: 'proj-1', default_start: expect.any(String) });
    expect(
      applied(rpc)
        .map((r) => r.id)
        .sort(),
    ).toEqual(['proc-cleaning', 'proc-demolition', 'proc-plumbing', 'proc-wallpaper']);
  });

  it('직접 입력 공정 수정: 순환이면 아무것도 저장하지 않고 ScheduleCycleError', async () => {
    const project = vectorProject();
    const { client, writes, rpc } = fakeClient(project);
    project.project_processes.push(
      makeProcess('custom-aaa111', '탄성코트', '2027-04-12', '2027-04-12', {
        id: 'proc-custom',
        is_custom: true,
        duration_days: 1,
        pred_keys: ['wallpaper'],
      }),
    );
    // 입주청소(모든 공정 뒤)를 선행으로 고르면 서로를 기다린다
    await expect(
      updateCustomProcess(client, 'proc-custom', { name: '탄성코트', days: 2, preds: ['cleaning'] }),
    ).rejects.toBeInstanceOf(ScheduleCycleError);
    expect(writes.mock.calls.filter((c) => c[1] !== 'select')).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();

    await updateCustomProcess(client, 'proc-custom', {
      name: '탄성 코트',
      days: 2,
      preds: ['wallpaper'],
    });
    expect(writes).toHaveBeenCalledWith('project_processes', 'update', {
      name: '탄성 코트',
      duration_days: 2,
      pred_keys: ['wallpaper'],
    });
    expect(applied(rpc).find((r) => r.id === 'proc-custom')).toMatchObject({ duration_days: 2 });
  });
});
