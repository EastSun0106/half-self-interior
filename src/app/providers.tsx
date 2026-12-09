import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { Toaster } from '@/components/ui/sonner';
import { AccessProvider } from '@/features/access/AccessProvider';
import type { ProjectClient } from '@/features/access/supabase';

type ProvidersProps = {
  children: ReactNode;
  /** 테스트용 가짜 Supabase 클라이언트 */
  clientFactory?: (code: string | null) => ProjectClient;
};

// 전역 Provider: TanStack Query(폴링·재조회 기본값은 12장) + 공유코드 + 토스트
export function Providers({ children, clientFactory }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 10_000, refetchOnWindowFocus: true, retry: 1 },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AccessProvider clientFactory={clientFactory}>
        {children}
        <Toaster />
      </AccessProvider>
    </QueryClientProvider>
  );
}
