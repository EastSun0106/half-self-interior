// 테스트용 앱 렌더러: 실제 라우트 + Provider, Supabase는 가짜 클라이언트로 대체
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import type { ProjectDetail } from '@/features/project/api';
import type { ProjectClient } from '@/features/access/supabase';

export type FakeRpc = ReturnType<typeof vi.fn>;

export type FakeBackend = {
  rpc?: FakeRpc;
  /** projects 조회 결과: 견적서 | 'invalid'(0건) | 'error'(통신 실패) */
  project?: ProjectDetail | 'invalid' | 'error' | (() => ProjectDetail | 'invalid' | 'error');
  /** quotes.select(updated_at).maybeSingle() 결과(동시 수정 감지). 기본: 픽스처 값 그대로 */
  quoteUpdatedAt?: string | null;
  /** from(table).update/delete 등 쓰기 호출 기록 */
  writes?: (...args: unknown[]) => void;
};

function fakeQuery(backend: FakeBackend, table: string) {
  const resolveProject = () => {
    const p = typeof backend.project === 'function' ? backend.project() : backend.project;
    if (p === 'invalid' || p === undefined)
      return { data: null, error: { code: 'PGRST116', message: 'no rows' } };
    if (p === 'error') return { data: null, error: { code: 'NET', message: 'Failed to fetch' } };
    return { data: structuredClone(p), error: null };
  };
  // 체이닝(select/eq/update/delete…)을 모두 받아 마지막에 결과를 돌려준다
  const chain: Record<string, unknown> = {};
  const record =
    (op: string) =>
    (...args: unknown[]) => {
      backend.writes?.(table, op, ...args);
      return chain;
    };
  for (const op of ['select', 'eq', 'update', 'delete', 'insert', 'order', 'limit']) chain[op] = record(op);
  chain.single = () => Promise.resolve(resolveProject());
  chain.maybeSingle = () =>
    Promise.resolve({
      data:
        backend.quoteUpdatedAt === null
          ? null
          : { updated_at: backend.quoteUpdatedAt ?? '2026-12-09T00:00:00.000Z' },
      error: null,
    });
  chain.then = (onFulfilled: (v: unknown) => unknown) =>
    Promise.resolve({ data: null, error: null }).then(onFulfilled);
  return chain;
}

/** rpc·from을 흉내 내는 가짜 클라이언트. 만들 때 받은 코드(헤더)를 기록한다 */
export function createFakeClientFactory(backend: FakeBackend) {
  const headers: (string | null)[] = [];
  const factory = (code: string | null) => {
    headers.push(code);
    return {
      rpc: backend.rpc ?? vi.fn(),
      from: (table: string) => fakeQuery(backend, table),
    } as unknown as ProjectClient;
  };
  return { factory, headers };
}

export function renderApp(path: string, rpcOrBackend: FakeRpc | FakeBackend = {}) {
  const backend: FakeBackend = typeof rpcOrBackend === 'function' ? { rpc: rpcOrBackend } : rpcOrBackend;
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const { factory, headers } = createFakeClientFactory(backend);
  const utils = render(
    <Providers clientFactory={factory}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, headers, backend, ...utils };
}
