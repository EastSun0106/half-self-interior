import { useQuery } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import { fetchPhotoData, photoDataKey } from '@/features/photos/api';

/** 사진 원본 한 장(base64). 사진은 바뀌지 않으므로 한 번만 받는다 */
export function usePhotoData(id: string | null | undefined) {
  const { client, code } = useAccess();
  return useQuery({
    queryKey: photoDataKey(code, id ?? ''),
    queryFn: () => fetchPhotoData(client, id!),
    enabled: !!id,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
  });
}
