// 함께 쓰기 확장(0002): 닉네임 · 보기 전용 링크 · 업체 견적 보기 · 욕실 묶음 · 수정이력
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY, ROLES_KEY } from '@/features/access/storage';
import { makeProcess, makeProject, vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
afterEach(() => window.localStorage.clear());

describe('닉네임', () => {
  it('수정 코드인데 닉네임이 없으면 먼저 받는다 · 중복이면 안내', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/', {
      project: vectorProject(),
      nickname: null,
      writes,
      insertError: { code: '23505', message: 'duplicate key' },
    });
    expect(await screen.findByRole('heading', { name: '닉네임을 정해 주세요' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '시작하기' }));
    expect(await screen.findByText('닉네임을 입력해 주세요')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/닉네임/), '엄마');
    await user.click(screen.getByRole('button', { name: '시작하기' }));
    expect(await screen.findByText('이미 사용 중인 닉네임이에요')).toBeInTheDocument();
    expect(writes).toHaveBeenCalledWith('project_members', 'insert', {
      project_id: 'proj-1',
      nickname: '엄마',
    });
  });

  it('등록되면 메인으로 들어가고 이 기기에 저장한다', async () => {
    const user = userEvent.setup();
    renderApp('/', { project: vectorProject(), nickname: null });
    await user.type(await screen.findByLabelText(/닉네임/), ' 아빠 ');
    await user.click(screen.getByRole('button', { name: '시작하기' }));
    expect(await screen.findByRole('region', { name: '공정 목록' })).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem('iq.nicknames')!)).toEqual({ NP23UUWZ: '아빠' });
  });
});

describe('보기 전용 링크', () => {
  beforeEach(() => window.localStorage.setItem(ROLES_KEY, JSON.stringify({ NP23UUWZ: 'view' })));

  it('닉네임 없이 바로 열리고, 수정·공유·이력·설정 메뉴가 없다', async () => {
    const user = userEvent.setup();
    renderApp('/', { project: vectorProject(), nickname: null });
    expect(await screen.findByText(/보기 전용 링크로 보고 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /공유코드/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '견적 등록' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '더보기' }));
    const menu = await screen.findByRole('menu');
    const items = within(menu)
      .getAllByRole('menuitem')
      .map((m) => m.textContent);
    expect(items).toEqual([
      '기본 정보 보기',
      '계약업체 정보 보기',
      '현장 앨범',
      '다른 견적서로 전환',
      '이 기기에서 나가기',
    ]);
  });

  it('공정 상세: 견적 [보기]만 있고 선택·등록·더보기 없음, 수정 화면 주소는 메인으로', async () => {
    const { router } = renderApp('/process/proc-wallpaper', { project: vectorProject(), nickname: null });
    const card = await screen.findByRole('article', { name: '한빛도배 견적' });
    expect(within(card).getByRole('button', { name: '한빛도배 견적 보기' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /선택/ })).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /더보기/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '견적 등록' })).not.toBeInTheDocument();
    await router.navigate('/settings');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});

describe('업체 견적 보기', () => {
  it('[보기] → 읽기 전용 시트(항목·최종 금액). 카드 아래에는 [수정]이 없고 더보기에만 있다', async () => {
    const user = userEvent.setup();
    renderApp('/process/proc-wallpaper', { project: vectorProject() });
    const card = await screen.findByRole('article', { name: '한빛도배 견적' });
    expect(within(card).queryByRole('button', { name: '수정' })).not.toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: '한빛도배 견적 보기' }));
    const sheet = await screen.findByRole('dialog', { name: '한빛도배 견적' });
    expect(within(sheet).getByText('실크벽지')).toBeInTheDocument();
    expect(within(sheet).getByText('3,300,000원')).toBeInTheDocument();
    expect(within(sheet).queryByRole('textbox')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(within(card).getByRole('button', { name: '한빛도배 견적 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '수정' })).toBeInTheDocument();
  });
});

describe('욕실 견적 묶음', () => {
  const bathroomProject = () =>
    makeProject([makeProcess('bathroom', '욕실', '2027-03-10', '2027-03-16', { duration_days: 5 })], {
      bathroom_count: 3,
    });

  it('욕실 개수만큼 욕실1~3 · 욕실1 복사 · 삭제 후 다시 추가 · 묶음 이름과 함께 저장', async () => {
    const user = userEvent.setup();
    const rpc = vi.fn().mockResolvedValue({ data: 'q-new', error: null });
    renderApp('/process/proc-bathroom/quotes/new', { project: bathroomProject(), rpc });
    await user.type(await screen.findByLabelText(/업체명/), '욕실명가');
    for (const n of [1, 2, 3])
      expect(screen.getByRole('region', { name: `욕실${n} 항목` })).toBeInTheDocument();

    const bath1 = screen.getByRole('region', { name: '욕실1 항목' });
    await user.selectOptions(within(bath1).getByRole('combobox'), '욕실 철거');
    await user.type(within(bath1).getByRole('textbox', { name: /금액/ }), '500000');

    // 욕실2: 비어 있으면 확인 없이 욕실1 내용으로 채운다
    await user.click(
      within(screen.getByRole('region', { name: '욕실2 항목' })).getByRole('button', { name: '욕실1 복사' }),
    );
    const bath2 = screen.getByRole('region', { name: '욕실2 항목' });
    expect(within(bath2).getByRole('combobox')).toHaveValue('욕실 철거');
    expect(within(bath2).getByRole('textbox', { name: /금액/ })).toHaveValue('500,000');

    // 욕실3 삭제 → [욕실 추가]로 다시 욕실3 → 다시 삭제
    await user.click(screen.getByRole('button', { name: '욕실3 삭제' }));
    expect(screen.queryByRole('region', { name: '욕실3 항목' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '욕실 추가' }));
    expect(screen.getByRole('region', { name: '욕실3 항목' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '욕실3 삭제' }));

    await user.click(screen.getAllByRole('button', { name: '저장하기' })[0]);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('save_quote', expect.anything()));
    const args = rpc.mock.calls.find(([fn]) => fn === 'save_quote')![1];
    expect(args.p_items).toEqual([
      expect.objectContaining({ name: '욕실 철거', amount: 500_000, group_name: '욕실1', sort_order: 0 }),
      expect.objectContaining({ name: '욕실 철거', amount: 500_000, group_name: '욕실2', sort_order: 1 }),
    ]);
  });

  it('입력한 욕실을 복사로 덮어쓰거나 지울 때는 한 번 더 묻는다', async () => {
    const user = userEvent.setup();
    renderApp('/process/proc-bathroom/quotes/new', { project: bathroomProject() });
    const bath2 = await screen.findByRole('region', { name: '욕실2 항목' });
    await user.type(within(bath2).getByRole('textbox', { name: /금액/ }), '1000');
    await user.click(within(bath2).getByRole('button', { name: '욕실1 복사' }));
    expect(
      await screen.findByRole('alertdialog', { name: '욕실2 항목을 욕실1 내용으로 바꿀까요?' }),
    ).toBeInTheDocument();
  });
});

describe('수정이력', () => {
  it('메인 더보기 [수정이력] → 모달에 최신순 목록', async () => {
    const user = userEvent.setup();
    renderApp('/', {
      project: vectorProject(),
      changeLogs: [
        {
          id: 'l2',
          project_id: 'proj-1',
          actor: '아빠',
          menu: '업체 견적',
          action: '수정',
          target: '도배 · 한빛도배',
          field: '항목 실크벽지 금액',
          old_value: '2,400,000원',
          new_value: '2,200,000원',
          created_at: '2026-12-10T05:32:00.000Z',
        },
        {
          id: 'l1',
          project_id: 'proj-1',
          actor: '엄마',
          menu: '견적서',
          action: '등록',
          target: '한빛아파트 · 32평',
          field: null,
          old_value: null,
          new_value: null,
          created_at: '2026-12-09T01:00:00.000Z',
        },
      ],
    });
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '수정이력' }));
    const dialog = await screen.findByRole('dialog', { name: '수정이력' });
    const rows = await within(dialog).findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('아빠');
    expect(rows[0]).toHaveTextContent('항목 실크벽지 금액');
    expect(rows[0]).toHaveTextContent('2,200,000원');
    expect(rows[1]).toHaveTextContent('엄마');
  });

  it('견적을 저장하면 수정자 닉네임으로 이력을 남긴다', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: 'q-new', error: null });
    renderApp('/process/proc-plumbing/quotes/new', { project: vectorProject(), rpc, writes });
    await user.type(await screen.findByLabelText(/업체명/), '물길설비');
    await user.selectOptions(screen.getByRole('combobox', { name: '1번째 항목' }), '배수 배관 교체');
    await user.type(screen.getByRole('textbox', { name: '배수 배관 교체 금액' }), '900000');
    await user.click(screen.getAllByRole('button', { name: '저장하기' })[0]);
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith(
        'change_logs',
        'insert',
        expect.arrayContaining([
          expect.objectContaining({
            actor: '테스터',
            menu: '업체 견적',
            action: '등록',
            target: '설비 · 물길설비',
            new_value: '최종 900,000원 · 항목 1개',
          }),
        ]),
      ),
    );
  });
});
