// 테스트용 앱 렌더러: 실제 라우트 + Provider, Supabase는 가짜 클라이언트로 대체
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import type { ProjectClient } from '@/features/access/supabase';

export type FakeRpc = ReturnType<typeof vi.fn>;

/** rpc만 흉내 내는 가짜 클라이언트. 만들 때 받은 코드(헤더)를 기록한다 */
export function createFakeClientFactory(rpc: FakeRpc) {
  const headers: (string | null)[] = [];
  const factory = (code: string | null) => {
    headers.push(code);
    return { rpc } as unknown as ProjectClient;
  };
  return { factory, headers };
}

export function renderApp(path: string, rpc: FakeRpc = vi.fn()) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const { factory, headers } = createFakeClientFactory(rpc);
  const utils = render(
    <Providers clientFactory={factory}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, headers, ...utils };
}
