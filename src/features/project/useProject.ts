// 견적서 조회 훅(12장): 30초 폴링(문서가 보일 때만) + 창 포커스 시 재조회, 무효 코드 처리(4장)
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import { touchRecent } from '@/features/access/storage';
import { fetchProject, InvalidCodeError } from '@/features/project/api';
import { notifyError } from '@/lib/toast';

export const projectQueryKey = (code: string | null) => ['project', code] as const;

export function useProject() {
  const { code, client, clearCode } = useAccess();

  const query = useQuery({
    queryKey: projectQueryKey(code),
    queryFn: () => fetchProject(client),
    enabled: code !== null,
    refetchInterval: 30_000, // 탭이 숨겨지면 멈춘다(refetchIntervalInBackground 기본 false)
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    retry: (count, error) => !(error instanceof InvalidCodeError) && count < 2,
  });

  // 견적서 0건 = 코드 폐기·오입력 → 코드를 지우고 /start 로
  const invalid = query.error instanceof InvalidCodeError;
  useEffect(() => {
    if (!invalid) return;
    // 코드를 지우면 AccessGuard가 안내 state와 함께 /start 로 보낸다
    clearCode('invalidated');
    notifyError('공유코드가 더 이상 유효하지 않아요');
  }, [invalid, clearCode]);

  // 최근 견적서 목록의 이름·평형을 최신으로
  const name = query.data?.apartment_name;
  const area = query.data?.area_pyeong;
  useEffect(() => {
    if (code && area !== undefined) touchRecent(code, { apartmentName: name ?? null, areaPyeong: area });
  }, [code, name, area]);

  return query;
}
