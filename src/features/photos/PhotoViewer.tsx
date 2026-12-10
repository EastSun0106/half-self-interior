import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Loader2,
  Pencil,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/components/ui/button';
import { dataUrl } from '@/features/files/prepare';
import type { PhotoMeta } from '@/features/photos/api';
import { uploadedLine } from '@/features/photos/model';
import { PhaseBadge } from '@/features/photos/PhotoThumb';
import { usePhotoData } from '@/features/photos/usePhotoData';
import { cn } from '@/lib/utils';

export type ViewerPhoto = PhotoMeta & { processName: string };

/**
 * 사진 한 장씩 보기: 시점·공정·장소, 올린 날짜·사람, 메모를 함께 보여준다.
 * 화면 맞춤 ↔ 확대(두 번 탭·확대 버튼), 좌우 버튼·방향키로 넘긴다. 편집 권한이 있으면 고치기·삭제.
 */
export function PhotoViewer({
  photos,
  index,
  onIndexChange,
  onEdit,
  onDelete,
}: {
  photos: ViewerPhoto[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
  onEdit?: (photo: ViewerPhoto) => void;
  onDelete?: (photo: ViewerPhoto) => void;
}) {
  const photo = index === null ? null : (photos[index] ?? null);
  const [zoomed, setZoomed] = useState(false);
  const go = (delta: number) => {
    if (index === null) return;
    const next = index + delta;
    if (next >= 0 && next < photos.length) {
      setZoomed(false);
      onIndexChange(next);
    }
  };

  return (
    <DialogPrimitive.Root
      open={photo !== null}
      onOpenChange={(open) => {
        if (!open) {
          setZoomed(false);
          onIndexChange(null);
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white outline-none"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') go(-1);
            if (e.key === 'ArrowRight') go(1);
          }}
          aria-describedby={undefined}
        >
          {photo && (
            <>
              <header className="flex items-start gap-1 px-2 pt-[env(safe-area-inset-top)]">
                <div className="min-w-0 flex-1 px-2 py-3">
                  <div className="flex items-center gap-2">
                    <PhaseBadge phase={photo.phase} />
                    <DialogPrimitive.Title className="truncate text-[16px] font-semibold">
                      {photo.processName} · {photo.place}
                    </DialogPrimitive.Title>
                  </div>
                  <p className="mt-1 text-[13px] text-white/75">
                    {photos.length > 1 && `${index! + 1} / ${photos.length} · `}
                    {uploadedLine(photo)}
                  </p>
                </div>
                <Button
                  variant="icon"
                  className="mt-1 text-white hover:bg-white/10"
                  aria-label={zoomed ? '화면에 맞추기' : '확대'}
                  onClick={() => setZoomed(!zoomed)}
                >
                  {zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
                </Button>
                <DialogPrimitive.Close asChild>
                  <Button variant="icon" className="mt-1 text-white hover:bg-white/10" aria-label="닫기">
                    <X className="size-6" />
                  </Button>
                </DialogPrimitive.Close>
              </header>

              <div className="relative min-h-0 flex-1">
                <PhotoBody
                  key={photo.id}
                  photo={photo}
                  zoomed={zoomed}
                  onToggleZoom={() => setZoomed(!zoomed)}
                />
                {photos.length > 1 && (
                  <>
                    <NavButton side="left" disabled={index === 0} onClick={() => go(-1)} />
                    <NavButton side="right" disabled={index === photos.length - 1} onClick={() => go(1)} />
                  </>
                )}
              </div>

              {(photo.memo || onEdit || onDelete) && (
                <footer className="flex items-end gap-2 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
                  <p className="min-w-0 flex-1 text-[15px] leading-[22px] whitespace-pre-wrap">
                    {photo.memo ?? <span className="text-white/60">메모 없음</span>}
                  </p>
                  {onEdit && (
                    <Button
                      variant="icon"
                      className="text-white hover:bg-white/10"
                      aria-label="사진 정보 고치기"
                      onClick={() => onEdit(photo)}
                    >
                      <Pencil className="size-5" />
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      variant="icon"
                      className="text-white hover:bg-white/10"
                      aria-label="사진 삭제"
                      onClick={() => onDelete(photo)}
                    >
                      <Trash2 className="size-5" />
                    </Button>
                  )}
                </footer>
              )}
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function NavButton({
  side,
  disabled,
  onClick,
}: {
  side: 'left' | 'right';
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === 'left' ? '이전 사진' : '다음 사진'}
      className={cn(
        'press absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-0',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Icon className="size-6" aria-hidden />
    </button>
  );
}

function PhotoBody({
  photo,
  zoomed,
  onToggleZoom,
}: {
  photo: ViewerPhoto;
  zoomed: boolean;
  onToggleZoom: () => void;
}) {
  const query = usePhotoData(photo.id);
  if (query.isError) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div>
          <ImageOff className="mx-auto size-10 text-white/60" aria-hidden />
          <p className="mt-3">사진을 불러오지 못했어요</p>
          <Button variant="outline" className="mt-4 text-foreground" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      </div>
    );
  }
  if (!query.data) return <Spinner />;
  return (
    <div
      className={cn('h-full overflow-auto overscroll-contain', !zoomed && 'grid place-items-center p-2')}
      onDoubleClick={onToggleZoom}
    >
      <img
        src={dataUrl(photo.mime, query.data)}
        alt={`${photo.processName} ${photo.place} 사진`}
        className={cn(zoomed ? 'max-w-none' : 'max-h-full max-w-full object-contain')}
        style={zoomed && photo.width ? { width: Math.max(photo.width, 1200) } : undefined}
        draggable={false}
      />
    </div>
  );
}

export function Spinner() {
  return (
    <div className="grid h-full place-items-center" role="status">
      <Loader2 className="size-8 animate-spin text-white/70" aria-hidden />
      <span className="sr-only">사진을 불러오는 중</span>
    </div>
  );
}
