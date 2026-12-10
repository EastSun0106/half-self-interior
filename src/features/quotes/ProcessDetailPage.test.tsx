import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { catalogPreds } from '@/features/timeline/catalog';
import { ACTIVE_CODE_KEY } from '@/features/access/storage';
import { makeQuote, vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

/** 도배: 한빛도배(VAT 별도, 공급가 3,000,000 → 3,300,000, 선택됨) + 바른도배(포함 3,200,000) + 새벽도배(포함 3,400,000) */
function project() {
  const p = vectorProject();
  const wall = p.project_processes.find((x) => x.key === 'wallpaper')!;
  wall.pred_keys = [...(catalogPreds('wallpaper', 'A') as string[])];
  wall.quotes[0].created_at = '2026-12-01T00:00:00.000Z';
  wall.quotes.push(
    makeQuote(wall.id, [['실크벽지', 3_200_000]], {
      id: 'q-barun',
      company_name: '바른도배',
      created_at: '2026-12-02T00:00:00.000Z',
    }),
    makeQuote(wall.id, [['실크벽지', 3_400_000]], {
      id: 'q-saebyeok',
      company_name: '새벽도배',
      created_at: '2026-12-03T00:00:00.000Z',
    }),
  );
  return p;
}
const quoteCard = (name: string) => screen.findByRole('article', { name: `${name} 견적` });

describe('P5 공정 상세 (M5)', () => {
  beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
  afterEach(() => window.localStorage.clear());

  it('표준 일정 박스: 일정·작업일·선행 공정', async () => {
    renderApp('/process/proc-wallpaper', { project: project() });
    const box = await screen.findByText(
      (_, el) => el?.tagName === 'P' && /^표준 일정 /.test(el.textContent ?? ''),
    );
    expect(box.textContent).toMatch(/4\/8\(목\) ~ (2027\/)?4\/9\(금\) · 작업일 2일$/);
    // 도배의 선행(마루·가구·필름…)이 견적서에 없으면 일정 계산처럼 거슬러 올라간다
    expect(screen.getByText(/^선행 공정: /).textContent).toBe('선행 공정: 철거, 설비');
  });

  it('견적 카드: 선택된 견적 맨 위·나머지 최신순, 메인에 표시 중, 부가세 계산 줄(5.8)', async () => {
    renderApp('/process/proc-wallpaper', { project: project() });
    const list = await screen.findByRole('region', { name: '견적 목록' });
    expect(
      within(list)
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(['한빛도배', '새벽도배', '바른도배']);
    const hanbit = await quoteCard('한빛도배');
    expect(within(hanbit).getByText('메인에 표시 중')).toBeInTheDocument();
    expect(within(hanbit).getByText('VAT 별도')).toBeInTheDocument();
    expect(within(hanbit).getByText('체크 합계(공급가) 3,000,000 + 부가세 10% 300,000')).toBeInTheDocument();
    expect(within(hanbit).getByText(/항목 3개\(2개 체크\)/)).toBeInTheDocument();
    expect(within(hanbit).getByRole('button', { name: '선택 해제' })).toBeInTheDocument();
    const barun = await quoteCard('바른도배');
    expect(within(barun).getByText('VAT 포함')).toBeInTheDocument();
    expect(within(barun).getByText('체크 합계 3,200,000 · 전체 3,200,000')).toBeInTheDocument();
    expect(within(barun).getByRole('button', { name: '이 견적 선택' })).toBeInTheDocument();
  });

  it('비교 표: 최종 금액 오름차순·최저·부가세 열, 안내 문구', async () => {
    renderApp('/process/proc-wallpaper', { project: project() });
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      '바른도배최저3,200,000원포함',
      '한빛도배3,300,000원별도+300,000',
      '새벽도배3,400,000원포함',
    ]);
    expect(
      screen.getByText('한빛도배는 공급가 3,000,000원으로 더 낮아 보이지만 부가세를 더하면 100,000원 비싸요'),
    ).toBeInTheDocument();
  });

  it('[이 견적 선택] → 즉시 반영(낙관적) + 토스트 + update 호출', async () => {
    const user = userEvent.setup();
    // 서버처럼 update를 반영하는 가짜 백엔드(재조회 후에도 선택이 유지되는지)
    const data = project();
    const writes = vi.fn((table: unknown, op: unknown, arg: unknown) => {
      if (table === 'project_processes' && op === 'update')
        data.project_processes.find((p) => p.key === 'wallpaper')!.selected_quote_id = (
          arg as { selected_quote_id: string }
        ).selected_quote_id;
    });
    renderApp('/process/proc-wallpaper', { project: () => data, writes });
    await user.click(within(await quoteCard('바른도배')).getByRole('button', { name: '이 견적 선택' }));
    expect(within(await quoteCard('바른도배')).getByText('메인에 표시 중')).toBeInTheDocument();
    expect(within(await quoteCard('한빛도배')).queryByText('메인에 표시 중')).not.toBeInTheDocument();
    expect(await screen.findByText('메인에 반영했어요')).toBeInTheDocument();
    expect(writes).toHaveBeenCalledWith('project_processes', 'update', { selected_quote_id: 'q-barun' });
  });

  it('견적 삭제 확인', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/process/proc-wallpaper', { project: project(), writes });
    await user.click(
      within(await quoteCard('새벽도배')).getByRole('button', { name: '새벽도배 견적 더보기' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '이 견적을 삭제할까요?' });
    expect(within(dialog).getByText('항목 1개도 함께 삭제돼요')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(writes).toHaveBeenCalledWith('quotes', 'delete'));
    expect(writes).toHaveBeenCalledWith('quotes', 'eq', 'id', 'q-saebyeok');
  });

  it('견적 0건: 빈 상태 + [견적 등록]', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/process/proc-cleaning', { project: project() });
    expect(await screen.findByText('아직 등록한 견적이 없어요')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '견적 등록' }));
    expect(router.state.location.pathname).toBe('/process/proc-cleaning/quotes/new');
  });
});
