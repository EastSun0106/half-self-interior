import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ACTIVE_CODE_KEY } from '@/features/access/storage';
import { vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

describe('라우터 골격', () => {
  afterEach(() => window.localStorage.clear());

  it('공유코드가 없으면 메인 접근 시 /start 로 보낸다', async () => {
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { name: '우리집 견적서' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/start');
  });

  it('코드 없이도 /new 에 들어갈 수 있다', async () => {
    const { router } = renderApp('/new');
    expect(await screen.findByRole('heading', { name: '새 견적서' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/new');
  });

  it('공유코드가 있으면 보호된 화면에 들어간다(새로고침 후 유지)', async () => {
    window.localStorage.setItem(ACTIVE_CODE_KEY, 'ABCD2345');
    const { router } = renderApp('/process/proc-wallpaper/quotes/new', { project: vectorProject() });
    expect(await screen.findByRole('heading', { name: '도배 견적 등록' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/process/proc-wallpaper/quotes/new');
  });

  it('없는 주소는 메인으로 보낸다', async () => {
    window.localStorage.setItem(ACTIVE_CODE_KEY, 'ABCD2345');
    const { router } = renderApp('/nowhere', { project: vectorProject() });
    await screen.findByRole('region', { name: '공정 목록' });
    expect(router.state.location.pathname).toBe('/');
  });
});
