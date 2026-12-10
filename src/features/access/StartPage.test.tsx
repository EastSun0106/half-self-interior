import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY, getRecent, touchRecent } from '@/features/access/storage';
import { renderApp } from '@/test/renderApp';

const rpcResult = (data: unknown, error: unknown = null) => vi.fn().mockResolvedValue({ data, error });

describe('P1 /start (M2)', () => {
  afterEach(() => window.localStorage.clear());

  it('입력하면 대문자로 바꾸고 4자 뒤에 하이픈을 넣는다, 8자가 차야 참여하기 활성화', async () => {
    const user = userEvent.setup();
    renderApp('/start');
    const input = await screen.findByLabelText('공유코드로 참여');
    const button = screen.getByRole('button', { name: '참여하기' });

    await user.type(input, 'np23uu');
    expect(input).toHaveValue('NP23-UU');
    expect(button).toBeDisabled();

    await user.type(input, 'wz');
    expect(input).toHaveValue('NP23-UUWZ');
    expect(button).toBeEnabled();
  });

  it('붙여넣기는 공백·하이픈을 지우고 다시 포맷한다', async () => {
    const user = userEvent.setup();
    renderApp('/start');
    const input = await screen.findByLabelText('공유코드로 참여');
    await user.click(input);
    await user.paste(' np23 - uuwz ');
    expect(input).toHaveValue('NP23-UUWZ');
  });

  it('금지 문자를 넣으면 오류 문구를 보여 준다', async () => {
    const user = userEvent.setup();
    renderApp('/start');
    const input = await screen.findByLabelText('공유코드로 참여');
    await user.type(input, 'HOME2027');
    expect(screen.getByText('0, 1, I, L, O는 코드에 쓰이지 않아요')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: '참여하기' })).toBeDisabled();
  });

  it('잘못된 코드: 오류 문구, 입력값 유지, 이동하지 않음', async () => {
    const user = userEvent.setup();
    const rpc = rpcResult(null);
    const { router } = renderApp('/start', rpc);
    const input = await screen.findByLabelText('공유코드로 참여');
    await user.type(input, 'ZZZZ9999{Enter}');

    expect(await screen.findByText('코드를 찾을 수 없어요. 다시 확인해 주세요.')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('share_code_role', { p_code: 'ZZZZ9999' });
    expect(input).toHaveValue('ZZZZ-9999');
    expect(router.state.location.pathname).toBe('/start');
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBeNull();
  });

  it('올바른 코드: 저장하고 메인으로 이동, 최근 목록에 추가, 헤더에 코드가 실린다', async () => {
    const user = userEvent.setup();
    const { router, headers } = renderApp('/start', rpcResult('edit'));
    await user.type(await screen.findByLabelText('공유코드로 참여'), 'np23-uuwz');
    await user.click(screen.getByRole('button', { name: '참여하기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBe('NP23UUWZ');
    expect(getRecent()[0].code).toBe('NP23UUWZ');
    expect(headers.at(-1)).toBe('NP23UUWZ');
  });

  it('네트워크 오류: 토스트 "연결이 원활하지 않아요" + 다시 시도', async () => {
    const user = userEvent.setup();
    renderApp('/start', rpcResult(null, { message: 'Failed to fetch' }));
    await user.type(await screen.findByLabelText('공유코드로 참여'), 'NP23UUWZ{Enter}');
    expect(await screen.findByText('연결이 원활하지 않아요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('무효 코드로 튕겨 온 경우 상단 안내를 보여 준다', async () => {
    const { router } = renderApp('/start');
    await screen.findByLabelText('공유코드로 참여');
    await router.navigate('/start', { state: { invalidated: true } });
    expect(await screen.findByText('공유코드가 더 이상 유효하지 않아요')).toBeInTheDocument();
  });

  it('최근 견적서: 목록 표시, 눌러서 진입, 삭제', async () => {
    touchRecent('AAAA2222', { apartmentName: '한빛아파트', areaPyeong: 32 }, new Date(2027, 0, 1));
    touchRecent('BBBB3333', {}, new Date(2027, 0, 2));
    const user = userEvent.setup();
    const { router } = renderApp('/start', rpcResult('edit'));

    const list = await screen.findByRole('list', { name: '최근 견적서' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveTextContent('한빛아파트 · 32평');
    expect(items[1]).toHaveTextContent('AAAA-2222');

    await user.click(within(items[0]).getByRole('button', { name: 'BBBB-3333 목록에서 삭제' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);

    await user.click(within(list).getByText('한빛아파트 · 32평'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBe('AAAA2222');
  });
});
