import { useQuery } from '@tanstack/react-query';
import { ImageIcon, MessageSquareText } from 'lucide-react';

import { useAccess } from '@/features/access/accessContext';
import { dataUrl } from '@/features/files/prepare';
import { fetchPhotoThumbs, photoThumbsKey, type PhotoMeta } from '@/features/photos/api';
import { PHASE_LABELS } from '@/features/photos/model';
import type { PhotoPhase } from '@/types/database';
import { cn } from '@/lib/utils';

/** 이 견적서 사진 전체의 썸네일(한 번에 가져와 공정 상세·앨범이 함께 쓴다) */
export function usePhotoThumbs(enabled: boolean) {
  const { client, code } = useAccess();
  return useQuery({
    queryKey: photoThumbsKey(code),
    queryFn: () => fetchPhotoThumbs(client),
    enabled,
    staleTime: Infinity, // 올리거나 지울 때 무효화한다
  }).data;
}

const BADGE: Record<PhotoPhase, string> = {
  before: 'bg-neutral-800/85 text-white',
  during: 'bg-[#5F6B66] text-white',
  after: 'bg-primary text-primary-foreground',
};

/** 시점 배지(글자로 구분하므로 색만으로 전달하지 않는다) */
export function PhaseBadge({ phase, className }: { phase: PhotoPhase; className?: string }) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-[11px] leading-4 font-bold', BADGE[phase], className)}>
      {PHASE_LABELS[phase]}
    </span>
  );
}

/** 정사각형 사진 칸(시점 배지 + 메모 있음 표시) */
export function PhotoThumb({
  photo,
  thumb,
  label,
  onOpen,
  className,
}: {
  photo: PhotoMeta;
  thumb: string | null | undefined;
  /** 스크린리더용 설명 */
  label: string;
  onOpen: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className={cn(
        'press relative block aspect-square w-full overflow-hidden rounded-lg border bg-secondary outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {thumb ? (
        <img src={dataUrl('image/jpeg', thumb)} alt="" className="size-full object-cover" />
      ) : (
        <span className="grid size-full place-items-center text-muted-foreground">
          <ImageIcon className="size-7" aria-hidden />
        </span>
      )}
      <PhaseBadge phase={photo.phase} className="absolute top-1.5 left-1.5" />
      {photo.memo && (
        <span className="absolute right-1.5 bottom-1.5 grid size-6 place-items-center rounded-md bg-white/90 text-foreground">
          <MessageSquareText className="size-3.5" aria-hidden />
        </span>
      )}
    </button>
  );
}
