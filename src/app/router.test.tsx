import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { routes } from '@/app/router';
import { ACTIVE_CODE_KEY } from '@/features/access/storage';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('라우터 골격 (M0)', () => {
  afterEach(() => window.localStorage.clear());

  it('공유코드가 없으면 메인 접근 시 /start 로 보낸다', async () => {
    const router = renderAt('/');
    expect(await screen.findByRole('heading', { name: '우리집 견적서' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/start');
  });

  it('코드 없이도 /new 에 들어갈 수 있다', async () => {
    const router = renderAt('/new');
    expect(await screen.findByRole('heading', { name: '새 견적서' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/new');
  });

  it('공유코드가 있으면 보호된 화면에 들어간다', async () => {
    window.localStorage.setItem(ACTIVE_CODE_KEY, 'ABCD2345');
    const router = renderAt('/process/p1/quotes/new');
    expect(await screen.findByRole('heading', { name: '견적 등록' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/process/p1/quotes/new');
  });

  it('없는 주소는 메인으로 보낸다', async () => {
    window.localStorage.setItem(ACTIVE_CODE_KEY, 'ABCD2345');
    const router = renderAt('/nowhere');
    await screen.findByText('준비 중인 화면이에요');
    expect(router.state.location.pathname).toBe('/');
  });
});
