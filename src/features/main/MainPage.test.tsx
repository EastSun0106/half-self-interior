import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ACTIVE_CODE_KEY, getRecent } from '@/features/access/storage';
import { vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

/** 공정 카드(제목 링크 이름으로 찾기) */
async function card(name: string) {
  const link = await screen.findByRole('link', { name });
  return link.closest('[id^="process-card-"]') as HTMLElement;
}

describe('P4 메인 (M4)', () => {
  beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
  afterEach(() => window.localStorage.clear());

  it('제목·요약: 총액 5,100,000원, 부가세 안내, 업체 선정 2 / 4', async () => {
    renderApp('/', { project: vectorProject() });
    expect(await screen.findByRole('heading', { name: '한빛아파트 · 32평(84A)' })).toBeInTheDocument();
    const summary = screen.getByText('선택 공정 합계 (부가세 포함)').closest('div')!;
    expect(within(summary).getByText('5,100,000원')).toBeInTheDocument();
    expect(within(summary).getByText('약 510만원')).toBeInTheDocument();
    expect(screen.getByText('부가세 별도 견적 1건에 부가세 300,000원을 더했어요')).toBeInTheDocument();
    expect(screen.getByText('2 / 4')).toBeInTheDocument();
    // 예산·입주일 미입력이면 해당 줄 숨김
    expect(screen.queryByText(/예산 (잔여|초과)/)).not.toBeInTheDocument();
    expect(screen.queryByText('입주까지')).not.toBeInTheDocument();
  });

  it('공정 카드 4가지 상황(5.4 표)', async () => {
    renderApp('/', { project: vectorProject() });

    // 1) 견적 0건: 견적 없음 + 표준 태그 + [견적 등록]
    const cleaning = await card('입주청소');
    expect(within(cleaning).getByText('견적 없음')).toBeInTheDocument();
    expect(within(cleaning).getByText('표준')).toBeInTheDocument();
    expect(within(cleaning).getByRole('button', { name: '견적 등록' })).toBeInTheDocument();

    // 2) 견적 있음·미선정: 견적 2건 + 업체 미선정 + 표준 + "견적을 골라 주세요"
    const plumbing = await card('설비');
    expect(within(plumbing).getByText('견적 2건')).toBeInTheDocument();
    expect(within(plumbing).getByText('업체 미선정')).toBeInTheDocument();
    expect(within(plumbing).getByText('표준')).toBeInTheDocument();
    expect(within(plumbing).getByText('견적을 골라 주세요')).toBeInTheDocument();

    // 3) 선택 견적(부가세 포함): 업체·시공자·전화, 확정 일정(태그 없음), 금액
    const demolition = await card('철거');
    expect(within(demolition).getByText('선정 완료')).toBeInTheDocument();
    expect(within(demolition).getByText('튼튼철거')).toBeInTheDocument();
    expect(within(demolition).getByText(/김철수/)).toBeInTheDocument();
    expect(within(demolition).getByRole('link', { name: /튼튼철거에 전화/ })).toHaveAttribute(
      'href',
      'tel:01012345678',
    );
    expect(within(demolition).queryByText('표준')).not.toBeInTheDocument();
    expect(within(demolition).queryByText('일부 추정')).not.toBeInTheDocument();
    expect(within(demolition).getByText('1,800,000원')).toBeInTheDocument();
    expect(within(demolition).queryByText('VAT 별도')).not.toBeInTheDocument();

    // 4) 선택 견적(부가세 별도): 최종 금액 + 공급가·부가세 + VAT 별도, 착공일만 → 일부 추정
    const wallpaper = await card('도배');
    expect(within(wallpaper).getByText('3,300,000원')).toBeInTheDocument();
    expect(within(wallpaper).getByText('공급가 3,000,000 + 부가세 300,000')).toBeInTheDocument();
    expect(within(wallpaper).getByText('VAT 별도')).toBeInTheDocument();
    expect(within(wallpaper).getByText('일부 추정')).toBeInTheDocument();
  });

  it('일정 표시 규칙 3가지: 확정 / 일부 추정 / 표준', async () => {
    renderApp('/', { project: vectorProject() });
    // 확정: 견적 날짜 그대로 3/8~3/10, 작업일 3일
    expect(
      within(await card('철거')).getByText(/3\/8\(월\) ~ (2027\/)?3\/10\(수\) · 3일/),
    ).toBeInTheDocument();
    // 일부 추정: 착공 4/9(금)만 → 작업일 2일, 주말 건너뛰어 4/12(월)
    expect(
      within(await card('도배')).getByText(/4\/9\(금\) ~ (2027\/)?4\/12\(월\) · 2일/),
    ).toBeInTheDocument();
    // 표준: 미선정은 표준 일정 3/10~3/12
    expect(
      within(await card('설비')).getByText(/3\/10\(수\) ~ (2027\/)?3\/12\(금\) · 3일/),
    ).toBeInTheDocument();
  });

  it('카드 정렬: 선택 견적 금액 높은 순, 미선정은 뒤에 일정순', async () => {
    renderApp('/', { project: vectorProject() });
    const list = await screen.findByRole('region', { name: '공정 목록' });
    const names = within(list)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    // 도배 3,300,000 > 철거 1,800,000 > 미선정(설비·입주청소)은 일정순
    expect(names).toEqual(['도배', '철거', '설비', '입주청소']);
  });

  it('공정 목록: 제목·선정 수, 일정순으로 바꾸면 공정표 순서(이 기기에 기억)', async () => {
    const user = userEvent.setup();
    renderApp('/', { project: vectorProject() });
    const list = await screen.findByRole('region', { name: '공정 목록' });
    expect(within(list).getByRole('heading', { level: 2 })).toHaveTextContent('공정 목록 4');
    expect(within(list).getByText('선정 2/4')).toBeInTheDocument();
    await user.click(within(list).getByRole('button', { name: '정렬: 금액순' }));
    await user.click(await screen.findByRole('menuitem', { name: /일정순/ }));
    const names = within(list)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(names).toEqual(['철거', '설비', '도배', '입주청소']);
    expect(window.localStorage.getItem('iq.processSort')).toBe('schedule');
    window.localStorage.removeItem('iq.processSort');
  });

  it('카드를 누르면 공정 상세로, [견적 등록]은 바로 견적 등록으로', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', { project: vectorProject() });
    await user.click(within(await card('입주청소')).getByRole('button', { name: '견적 등록' }));
    expect(router.state.location.pathname).toBe('/process/proc-cleaning/quotes/new');
    await router.navigate('/');
    await user.click(await screen.findByRole('link', { name: '설비' }));
    expect(router.state.location.pathname).toBe('/process/proc-plumbing');
  });

  it('간트 막대를 누르면 일정 말풍선이 뜨고, "공정 상세 보기"를 누르면 공정 화면으로 들어간다', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', { project: vectorProject() });
    await user.click(await screen.findByRole('button', { name: /^설비 .*\(표준\)$/ }));
    const tip = await screen.findByRole('group', { name: '설비 일정' });
    expect(tip).toHaveTextContent(/3\/10\(수\) ~ 3\/12\(금\)/);
    await user.click(within(tip).getByRole('button', { name: /공정 상세 보기/ }));
    expect(router.state.location.pathname).toBe('/process/proc-plumbing');
  });

  it('예산 초과·입주 여유 표시', async () => {
    renderApp('/', { project: vectorProject({ budget: 5_000_000, move_in_date: '2027-04-20' }) });
    expect(await screen.findByText('예산 초과')).toBeInTheDocument();
    expect(screen.getByText('100,000원')).toHaveClass('text-destructive');
    expect(screen.getByText('여유 5일')).toHaveClass('text-success-foreground');
  });

  it('최근 견적서 목록에 이름·평형을 기록한다', async () => {
    renderApp('/', { project: vectorProject() });
    await screen.findByRole('region', { name: '공정 목록' });
    expect(getRecent()[0]).toMatchObject({ code: 'NP23UUWZ', apartmentName: '한빛아파트', areaPyeong: 32 });
  });

  it('코드가 무효(0건)면 코드를 지우고 /start 로 보내 안내한다', async () => {
    const { router } = renderApp('/', { project: 'invalid' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBeNull();
    // 상단 안내 박스(토스트와 별개)
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((a) => a.textContent === '공유코드가 더 이상 유효하지 않아요')).toBe(true);
  });

  it('이 기기에서 나가기: 확인 후 코드만 지우고 /start', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', { project: vectorProject() });
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '이 기기에서 나가기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '이 기기에서 나갈까요?' });
    await user.click(within(dialog).getByRole('button', { name: '나가기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBeNull();
  });

  it('코드 칩을 누르면 공유 시트', async () => {
    const user = userEvent.setup();
    renderApp('/', { project: vectorProject() });
    await user.click(await screen.findByRole('button', { name: /공유코드 NP23-UUWZ, 공유하기/ }));
    const sheet = await screen.findByRole('dialog', { name: '견적서 공유' });
    expect(within(sheet).getByRole('button', { name: '코드 복사' })).toBeInTheDocument();
  });
});
