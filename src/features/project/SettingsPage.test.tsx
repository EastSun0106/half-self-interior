import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY } from '@/features/access/storage';
import { makeProcess, vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

function backend() {
  const writes = vi.fn();
  const rpc = vi.fn().mockResolvedValue({ data: 0, error: null });
  const project = vectorProject({ holidays: ['2027-03-09'] });
  project.project_processes.find((p) => p.key === 'cleaning')!.pred_keys = ['*'];
  return { project, writes, rpc };
}

describe('P7 설정 (M6)', () => {
  beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
  afterEach(() => window.localStorage.clear());

  it('행 요약: 기본 정보 · 공정 수 · 작업 불가일, 공유코드, 변경 준비 중', async () => {
    renderApp('/settings', backend());
    expect(await screen.findByText(/^한빛아파트 · 32평 · 착공 (2027\/)?3\/8\(월\)$/)).toBeInTheDocument();
    expect(screen.getByText('4개 공정 · 직접 입력 0개')).toBeInTheDocument();
    expect(screen.getByText('토·일 · 지정일 1개')).toBeInTheDocument();
    expect(screen.getByText('NP23-UUWZ')).toBeInTheDocument();
    expect(screen.getByText('준비 중')).toBeInTheDocument();
  });

  it('함께 쓰는 사람: 인원수 · 닉네임 · 연결일시, 내 닉네임에 "나" 표시', async () => {
    renderApp('/settings', {
      ...backend(),
      nickname: '엄마',
      members: [
        { id: 'm1', nickname: '엄마', created_at: '2026-12-01T00:12:00.000Z' },
        { id: 'm2', nickname: '아빠', created_at: '2026-12-06T01:12:00.000Z' },
      ],
    });
    expect(await screen.findByRole('heading', { name: '함께 쓰는 사람 · 2명' })).toBeInTheDocument();
    const section = screen.getByRole('region', { name: '함께 쓰는 사람' });
    expect(within(section).getByText('아빠')).toBeInTheDocument();
    expect(within(section).getByText('나')).toBeInTheDocument();
    expect(within(section).getByText('처음 만든 사람')).toBeInTheDocument();
    expect(within(section).getAllByText(/연결$/)).toHaveLength(2);
  });

  it('메인 더보기 "기본 정보 보기": 메인에서 보기 → [수정]/[취소] 토글 → 닫으면 메인에 그대로', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', backend());
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '기본 정보 보기' }));
    const view = await screen.findByRole('dialog', { name: '기본 정보 보기' });
    expect(within(view).getByText(/^32평/)).toBeInTheDocument();
    expect(within(view).queryByLabelText(/평형/)).not.toBeInTheDocument(); // 읽기 전용
    await user.click(within(view).getByRole('button', { name: '수정' }));
    const edit = await screen.findByRole('dialog', { name: '기본 정보 수정' });
    expect(within(edit).getByLabelText(/평형/)).toHaveValue('32');
    await user.click(within(edit).getByRole('button', { name: '취소' }));
    expect(await screen.findByRole('dialog', { name: '기본 정보 보기' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/'); // 설정으로 넘어가지 않는다
  });

  it('메인 더보기 "설정" → 설정 화면', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', backend());
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '설정' }));
    expect(router.state.location.pathname).toBe('/settings');
  });

  it('기본 정보: 착공일을 바꾸면 안내 → 저장 시 update + apply_schedule', async () => {
    const user = userEvent.setup();
    const b = backend();
    renderApp('/settings', b);
    await user.click(await screen.findByRole('button', { name: /^기본 정보/ }));
    await user.click(
      within(await screen.findByRole('dialog', { name: '기본 정보 보기' })).getByRole('button', {
        name: '수정',
      }),
    );
    const sheet = await screen.findByRole('dialog', { name: '기본 정보 수정' });
    expect(within(sheet).getByLabelText(/평형/)).toHaveValue('32');
    expect(within(sheet).queryByText(/표준 일정을 다시 계산해요/)).not.toBeInTheDocument();
    // 메모만 바꾸면 안내 없음
    await user.type(within(sheet).getByLabelText('메모'), '확장');
    expect(within(sheet).queryByText(/표준 일정을 다시 계산해요/)).not.toBeInTheDocument();
    const start = within(sheet).getByLabelText(/착공일/);
    await user.clear(start);
    await user.type(start, '2027-03-15');
    expect(
      within(sheet).getByText('표준 일정을 다시 계산해요. 업체 견적에 입력한 날짜는 바뀌지 않아요.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    await waitFor(() => expect(b.rpc).toHaveBeenCalledWith('apply_schedule', expect.anything()));
    expect(b.writes).toHaveBeenCalledWith(
      'projects',
      'update',
      expect.objectContaining({ start_date: '2027-03-15', memo: '확장' }),
    );
    expect(await screen.findByText('저장했어요')).toBeInTheDocument();
  });

  it('작업 불가일 시트: 지정일 삭제 → 재계산', async () => {
    const user = userEvent.setup();
    const b = backend();
    renderApp('/settings', b);
    await user.click(await screen.findByRole('button', { name: /작업 불가일/ }));
    const sheet = await screen.findByRole('dialog', { name: '작업 불가일' });
    await user.click(within(sheet).getByRole('button', { name: /3\/9\(화\) 삭제/ }));
    expect(within(sheet).getByText(/표준 일정을 다시 계산해요/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    await waitFor(() =>
      expect(b.writes).toHaveBeenCalledWith('projects', 'update', {
        non_working_weekdays: [0, 6],
        holidays: [],
        public_holidays: false,
      }),
    );
    await waitFor(() => expect(b.rpc).toHaveBeenCalledWith('apply_schedule', expect.anything()));
  });

  it('공정 편집: 행 요약, 삭제 확인 문구', async () => {
    const user = userEvent.setup();
    const b = backend();
    renderApp('/settings', b);
    await user.click(await screen.findByRole('button', { name: /공정 편집/ }));
    const sheet = await screen.findByRole('dialog', { name: '공정 편집' });
    const rows = within(within(sheet).getByRole('list', { name: '공정 목록' })).getAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('p')!.textContent)).toEqual(['철거', '설비', '도배', '입주청소']);
    expect(rows[3]).toHaveTextContent('작업일 1일 · 선행: 모든 공정');
    await user.click(within(sheet).getByRole('button', { name: '설비 더보기' }));
    expect(screen.queryByRole('menuitem', { name: '편집' })).not.toBeInTheDocument(); // 카탈로그 공정은 삭제만
    await user.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '설비 공정을 삭제할까요?' });
    expect(within(dialog).getByText('견적 2건도 함께 삭제돼요.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(b.writes).toHaveBeenCalledWith('project_processes', 'delete'));
    expect(b.rpc).toHaveBeenCalledWith('apply_schedule', expect.anything());
  });

  it('공정 추가: 이미 있는 공정은 목록에 없고, 직접 입력 중복은 오류', async () => {
    const user = userEvent.setup();
    const b = backend();
    renderApp('/settings', { ...b, project: vectorProject() });
    await user.click(await screen.findByRole('button', { name: /공정 편집/ }));
    await user.click(await screen.findByRole('button', { name: '공정 추가' }));
    const sheet = await screen.findByRole('dialog', { name: '공정 추가' });
    expect(within(sheet).queryByRole('checkbox', { name: '도배' })).not.toBeInTheDocument();
    await user.click(within(sheet).getByRole('checkbox', { name: '전기' }));
    await user.type(within(sheet).getByLabelText('직접 입력'), '도배');
    await user.click(within(sheet).getByRole('button', { name: '추가' }));
    expect(within(sheet).getByText('이미 있는 공정이에요')).toBeInTheDocument();
    await user.clear(within(sheet).getByLabelText('직접 입력'));
    await user.type(within(sheet).getByLabelText('직접 입력'), '탄성코트{Enter}');
    await user.click(within(sheet).getByRole('button', { name: '2개 추가' }));
    await waitFor(() =>
      expect(b.writes).toHaveBeenCalledWith('project_processes', 'insert', expect.any(Array)),
    );
    expect(await screen.findByText('공정 2개를 추가했어요')).toBeInTheDocument();
  });

  it('직접 입력 공정 편집: 순환이면 "선행 공정이 서로를 기다리게 돼요"', async () => {
    const user = userEvent.setup();
    const b = backend();
    b.project.project_processes.push(
      makeProcess('custom-aaa111', '탄성코트', '2027-04-12', '2027-04-12', {
        id: 'proc-custom',
        is_custom: true,
        duration_days: 1,
        pred_keys: ['wallpaper'],
        sort_order: 3,
      }),
    );
    renderApp('/settings', b);
    await user.click(await screen.findByRole('button', { name: /공정 편집/ }));
    await user.click(await screen.findByRole('button', { name: '탄성코트 더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '편집' }));
    const sheets = await screen.findAllByRole('dialog', { name: '공정 편집' });
    const edit = sheets[sheets.length - 1];
    expect(within(edit).getByRole('checkbox', { name: '도배' })).toBeChecked();
    await user.click(within(edit).getByRole('checkbox', { name: '입주청소' }));
    await user.click(within(edit).getByRole('button', { name: '저장하기' }));
    expect(await within(edit).findByRole('alert')).toHaveTextContent('선행 공정이 서로를 기다리게 돼요');
    expect(b.writes).not.toHaveBeenCalledWith('project_processes', 'update', expect.anything());
  });

  it('이 기기에서 나가기', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/settings', backend());
    await user.click(await screen.findByRole('button', { name: '이 기기에서 나가기' }));
    await user.click(
      within(await screen.findByRole('alertdialog', { name: '이 기기에서 나갈까요?' })).getByRole('button', {
        name: '나가기',
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBeNull();
  });
});
