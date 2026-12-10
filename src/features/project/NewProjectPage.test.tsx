import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY, getRecent } from '@/features/access/storage';
import { vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

const created = () =>
  vi.fn().mockResolvedValue({ data: [{ project_id: 'p-1', share_code: 'NP23UUWZ' }], error: null });

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/내 닉네임/), '엄마');
  await user.type(screen.getByLabelText('아파트명'), '한빛아파트');
  await user.type(screen.getByLabelText(/평형/), '32');
  await user.type(screen.getByLabelText(/착공일/), '2027-03-08');
  await user.click(screen.getByRole('button', { name: '올수리' }));
}

describe('P3 /new (M3)', () => {
  afterEach(() => window.localStorage.clear());

  it('필수값이 비어 있으면 생성하지 않고 첫 오류 필드(평형)에 포커스한다', async () => {
    const user = userEvent.setup();
    const rpc = vi.fn();
    renderApp('/new', rpc);
    await user.click((await screen.findAllByRole('button', { name: '견적서 만들기' }))[0]);

    // 닉네임이 맨 위라 먼저 포커스·안내한다
    const nickname = screen.getByLabelText(/내 닉네임/);
    await waitFor(() => expect(nickname).toHaveFocus());
    expect(screen.getByText('닉네임을 입력해 주세요')).toBeInTheDocument();
    expect(screen.getByText('평형을 5~150 사이 숫자로 입력해 주세요')).toBeInTheDocument();
    expect(screen.getByText('착공일을 선택해 주세요')).toBeInTheDocument();
    expect(screen.getByText('공정을 하나 이상 골라 주세요')).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('프리셋은 현재 선택을 대체하고, 개수를 보여 준다', async () => {
    const user = userEvent.setup();
    renderApp('/new');
    await user.click(await screen.findByRole('button', { name: '올수리' }));
    expect(screen.getByText('13개 선택')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '도배·장판' }));
    expect(screen.getByText('3개 선택')).toBeInTheDocument();
  });

  it('직접 입력 공정: 추가·중복 거부·삭제', async () => {
    const user = userEvent.setup();
    renderApp('/new');
    const input = await screen.findByLabelText('직접 입력 공정 이름');
    await user.type(input, '탄성코트{Enter}');
    expect(screen.getByRole('button', { name: '탄성코트 삭제' })).toBeInTheDocument();
    expect(screen.getByText('1개 선택')).toBeInTheDocument();

    await user.type(input, '도배{Enter}');
    expect(screen.getByText('이미 있는 공정이에요')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '탄성코트 삭제' }));
    expect(screen.getByText('0개 선택')).toBeInTheDocument();
  });

  it('모바일: 공정 칩 영역을 누르면 시트가 열리고 [N개 선택 완료]로 반영한다', async () => {
    const user = userEvent.setup();
    renderApp('/new');
    await user.click(await screen.findByRole('button', { name: /공정 선택 열기/ }));
    const sheet = await screen.findByRole('dialog', { name: '공정 선택' });
    await user.type(within(sheet).getByLabelText('공정 검색'), '도');
    await user.click(within(sheet).getByLabelText('도배'));
    await user.click(within(sheet).getByLabelText('도장'));
    await user.click(within(sheet).getByRole('button', { name: '2개 선택 완료' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('2개 선택')).toBeInTheDocument();
  });

  it('필수값이 유효하면 표준 일정 미리보기를 보여 준다(9.5 벡터 A 기간)', async () => {
    const user = userEvent.setup();
    renderApp('/new');
    await screen.findByLabelText('아파트명');
    await fillRequired(user);
    const preview = await screen.findByRole('complementary', { name: '표준 일정 미리보기' });
    expect(
      await within(preview).findByText(/^(2027\/)?3\/8\(월\) ~ (2027\/)?4\/15\(목\)$/),
    ).toBeInTheDocument();
    // 처음 6개만, [전체 보기]로 13개
    expect(within(preview).getAllByRole('img')).toHaveLength(6);
    await user.click(within(preview).getByRole('button', { name: '전체 보기 (13개 공정)' }));
    expect(within(preview).getAllByRole('img')).toHaveLength(13);
  });

  it('생성: create_project에 일정 스냅샷 전달 → 공유코드 모달 → 시작하기로 메인', async () => {
    const user = userEvent.setup();
    const rpc = created();
    const { router } = renderApp('/new', { rpc, project: vectorProject() });
    await screen.findByLabelText('아파트명');
    await fillRequired(user);
    await user.click(screen.getAllByRole('button', { name: '견적서 만들기' })[0]);

    const dialog = await screen.findByRole('dialog', { name: '공유코드' });
    expect(within(dialog).getByText('NP23-UUWZ')).toBeInTheDocument();

    const [name, args] = rpc.mock.calls[0];
    expect(name).toBe('create_project');
    expect(args.p_nickname).toBe('엄마');
    expect(args.p_project).toMatchObject({
      apartment_name: '한빛아파트',
      area_pyeong: 32,
      start_date: '2027-03-08',
      non_working_weekdays: [0, 6],
      finish_order: 'A',
    });
    expect(args.p_processes).toHaveLength(13);
    expect(args.p_processes[0]).toEqual({
      key: 'demolition',
      name: '철거',
      is_custom: false,
      sort_order: 0,
      duration_days: 2,
      pred_keys: [],
      lag_days: 0,
      default_start: '2027-03-08',
      default_end: '2027-03-09',
    });
    expect(args.p_processes.at(-1)).toMatchObject({
      key: 'cleaning',
      pred_keys: ['*'],
      default_end: '2027-04-15',
    });

    // 코드는 모달이 뜨는 즉시 저장된다
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBe('NP23UUWZ');
    expect(getRecent()[0]).toMatchObject({ code: 'NP23UUWZ', apartmentName: '한빛아파트', areaPyeong: 32 });

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: '공유코드' })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: '시작하기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('생성 실패: 폼 유지 + 오류 토스트', async () => {
    const user = userEvent.setup();
    renderApp('/new', vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } }));
    await screen.findByLabelText('아파트명');
    await fillRequired(user);
    await user.click(screen.getAllByRole('button', { name: '견적서 만들기' })[0]);
    expect(await screen.findByText('견적서를 만들지 못했어요')).toBeInTheDocument();
    expect(screen.getByLabelText('아파트명')).toHaveValue('한빛아파트');
  });
});
