import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY } from '@/features/access/storage';
import { renderApp } from '@/test/renderApp';

describe('P2 /join/:code (M2)', () => {
  afterEach(() => window.localStorage.clear());

  it('유효한 코드면 저장하고 메인으로 간다', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const { router } = renderApp('/join/np23-uuwz', rpc);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(rpc).toHaveBeenCalledWith('verify_share_code', { p_code: 'NP23UUWZ' });
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBe('NP23UUWZ');
  });

  it('없는 코드면 /start 로 보내 코드를 채우고 오류를 보여 준다', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    const { router } = renderApp('/join/ZZZZ9999', rpc);
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    expect(await screen.findByLabelText('공유코드로 참여')).toHaveValue('ZZZZ-9999');
    expect(screen.getByText('코드를 찾을 수 없어요. 다시 확인해 주세요.')).toBeInTheDocument();
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBeNull();
  });

  it('형식이 틀린 코드는 서버에 묻지 않고 /start 로 보낸다', async () => {
    const rpc = vi.fn();
    const { router } = renderApp('/join/HOME', rpc);
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    expect(rpc).not.toHaveBeenCalled();
  });
});
