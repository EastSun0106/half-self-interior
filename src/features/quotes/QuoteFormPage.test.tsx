import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY } from '@/features/access/storage';
import { vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

const NEW = '/process/proc-wallpaper/quotes/new';
const bar = () => document.querySelector('.sticky-total') as HTMLElement;

describe('P6 견적 등록·수정 (M5)', () => {
  beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
  afterEach(() => window.localStorage.clear());

  it('제목·업체명 자동 포커스·표준 일정 도움말·메인 표시 기본값(선택 견적 있음 → 해제)', async () => {
    renderApp(NEW, { project: vectorProject() });
    expect(await screen.findByRole('heading', { name: '도배 견적 등록' })).toBeInTheDocument();
    expect(screen.getByLabelText(/업체명/)).toHaveFocus();
    expect(
      screen.getByText(/비워 두면 표준 일정\((2027\/)?4\/8~(2027\/)?4\/9\)으로 표시돼요/),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '저장 후 이 견적을 메인에 표시' })).not.toBeChecked();
  });

  it('선택 견적이 없는 공정이면 메인 표시 기본 체크', async () => {
    renderApp('/process/proc-plumbing/quotes/new', { project: vectorProject() });
    expect(await screen.findByRole('checkbox', { name: '저장 후 이 견적을 메인에 표시' })).toBeChecked();
  });

  it('항목 셀렉트: 공정 추천 그룹 + 공통 + 직접 입력, 직접 입력이면 Input이 나타나 포커스', async () => {
    const user = userEvent.setup();
    renderApp(NEW, { project: vectorProject() });
    const select = await screen.findByRole('combobox', { name: '1번째 항목' });
    const groups = [...select.querySelectorAll('optgroup')].map((g) => [g.label, g.children.length]);
    expect(groups).toEqual([
      ['도배 추천 항목', 6],
      ['공통', 7],
    ]);
    const options = (select as HTMLSelectElement).options;
    expect(options[options.length - 1]).toHaveTextContent('직접 입력');
    await user.selectOptions(select, '직접 입력');
    const custom = await screen.findByRole('textbox', { name: '항목명' });
    await waitFor(() => expect(custom).toHaveFocus());
    await user.type(custom, '거실 포인트');
    // 다른 옵션으로 바꾸면 Input이 사라지고 값은 버린다
    await user.selectOptions(select, '실크벽지');
    expect(screen.queryByRole('textbox', { name: '항목명' })).not.toBeInTheDocument();
    await user.selectOptions(select, '직접 입력');
    expect(await screen.findByRole('textbox', { name: '항목명' })).toHaveValue('');
  });

  it('부가세 별도 체크: 하단 합계가 즉시 바뀐다(5.8 P6)', async () => {
    const user = userEvent.setup();
    renderApp(NEW, { project: vectorProject() });
    await user.selectOptions(await screen.findByRole('combobox', { name: '1번째 항목' }), '실크벽지');
    await user.type(screen.getByRole('textbox', { name: '실크벽지 금액' }), '2400000');
    expect(screen.getByRole('textbox', { name: '실크벽지 금액' })).toHaveValue('2,400,000');
    await user.click(screen.getByRole('button', { name: '항목 추가' }));
    const second = screen.getByRole('combobox', { name: '2번째 항목' });
    await waitFor(() => expect(second).toHaveFocus());
    await user.selectOptions(second, '인건비');
    await user.type(screen.getByRole('textbox', { name: '인건비 금액' }), '600000');
    expect(bar()).toHaveTextContent('체크 2개 합계 3,000,000');
    expect(bar()).toHaveTextContent('3,000,000원');

    await user.click(screen.getByRole('checkbox', { name: /부가세 별도/ }));
    expect(bar()).toHaveTextContent('체크 2개 · 공급가 3,000,000');
    expect(bar()).toHaveTextContent('부가세 10% +300,000');
    expect(bar()).toHaveTextContent('3,300,000원');

    // 체크 해제 행은 합계에서 빠지고 전체 합계 문구에 표시
    await user.click(screen.getByRole('checkbox', { name: '인건비 포함' }));
    expect(bar()).toHaveTextContent('부가세 10% +240,000');
    expect(screen.getByText(/전체 항목 합계/)).toHaveTextContent(
      '전체 항목 합계 3,000,000원 (체크 안 한 1개 포함)',
    );
  });

  it('검증: 빈 저장 → 오류 표시', async () => {
    const user = userEvent.setup();
    const rpc = vi.fn();
    renderApp(NEW, { project: vectorProject(), rpc });
    await user.click(await screen.findByRole('button', { name: '저장하기' }));
    expect(await screen.findByText('업체명을 입력해 주세요')).toBeInTheDocument();
    expect(screen.getByText('항목을 골라 주세요')).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('저장: save_quote 1회 → P5로 이동 + 토스트', async () => {
    const user = userEvent.setup();
    const rpc = vi.fn().mockResolvedValue({ data: 'q-new', error: null });
    const { router } = renderApp(NEW, { project: vectorProject(), rpc });
    await user.type(await screen.findByLabelText(/업체명/), '바른도배');
    await user.type(screen.getByLabelText('연락처'), '01098765432');
    expect(screen.getByLabelText('연락처')).toHaveValue('010-9876-5432');
    await user.selectOptions(screen.getByRole('combobox', { name: '1번째 항목' }), '합지벽지');
    await user.type(screen.getByRole('textbox', { name: '합지벽지 금액' }), '1800000');
    await user.click(screen.getByRole('checkbox', { name: /부가세 별도/ }));
    await user.click(screen.getByRole('button', { name: '저장하기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/process/proc-wallpaper'));
    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe('save_quote');
    expect(args.p_quote).toMatchObject({
      id: null,
      project_id: 'proj-1',
      process_id: 'proc-wallpaper',
      company_name: '바른도배',
      phone: '010-9876-5432',
      vat_excluded: true,
      select_after_save: false,
    });
    expect(args.p_items).toEqual([
      { name: '합지벽지', amount: 1_800_000, is_checked: true, sort_order: 0, memo: '', group_name: null },
    ]);
    expect(await screen.findByText('견적을 저장했어요')).toBeInTheDocument();
  });

  it('수정: 저장값 복원(목록에 없는 이름은 직접 입력), 다른 사람이 먼저 수정했으면 확인', async () => {
    const user = userEvent.setup();
    const project = vectorProject();
    const wall = project.project_processes.find((p) => p.key === 'wallpaper')!;
    wall.quotes[0].quote_items[2].name = '걸레받이 철거(거실)';
    const rpc = vi.fn().mockResolvedValue({ data: wall.quotes[0].id, error: null });
    renderApp(`/process/proc-wallpaper/quotes/${wall.quotes[0].id}`, {
      project,
      rpc,
      quoteUpdatedAt: '2026-12-09T09:00:00.000Z', // 화면을 연 뒤 바뀜
    });
    expect(await screen.findByRole('heading', { name: '도배 견적 수정' })).toBeInTheDocument();
    expect(screen.getByLabelText(/업체명/)).toHaveValue('한빛도배');
    expect(screen.getByRole('checkbox', { name: /부가세 별도/ })).toBeChecked();
    expect(screen.getByRole('combobox', { name: '3번째 항목' })).toHaveValue('__custom__');
    expect(screen.getByRole('textbox', { name: '항목명' })).toHaveValue('걸레받이 철거(거실)');
    expect(bar()).toHaveTextContent('3,300,000원');

    await user.click(screen.getByRole('button', { name: '저장하기' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: '다른 사람이 먼저 수정했어요. 덮어쓸까요?',
    });
    expect(rpc).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: '덮어쓰기' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(rpc.mock.calls[0][1].p_quote).toMatchObject({ id: wall.quotes[0].id, select_after_save: true });
  });

  it('이탈 확인: 변경 후 뒤로가기 → [계속 작성]이면 머무름, [나가기]면 이동', async () => {
    const user = userEvent.setup();
    const { router } = renderApp(NEW, { project: vectorProject() });
    await user.type(await screen.findByLabelText(/업체명/), '바');
    await router.navigate('/process/proc-wallpaper');
    const dialog = await screen.findByRole('alertdialog', {
      name: '저장하지 않은 변경 사항이 있어요. 나갈까요?',
    });
    await user.click(within(dialog).getByRole('button', { name: '계속 작성' }));
    expect(router.state.location.pathname).toBe(NEW);
    void router.navigate('/process/proc-wallpaper');
    await user.click(
      within(await screen.findByRole('alertdialog', { name: /저장하지 않은/ })).getByRole('button', {
        name: '나가기',
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/process/proc-wallpaper'));
  });

  it('이탈 확인: 뒤로가기(POP)로 뜬 확인 창에서 [나가기]를 누르면 실제로 나간다', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/process/proc-wallpaper', { project: vectorProject() });
    await screen.findByRole('heading', { name: '도배', level: 1 });
    await router.navigate(NEW, { state: { fromDetail: true } });
    await user.type(await screen.findByLabelText(/업체명/), '바');
    void router.navigate(-1);
    const dialog = await screen.findByRole('alertdialog', { name: /저장하지 않은/ });
    await user.click(within(dialog).getByRole('button', { name: '나가기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/process/proc-wallpaper'));
  });
});
