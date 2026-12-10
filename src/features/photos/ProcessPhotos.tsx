import { useMemo, useState } from 'react';
import { Camera, Plus } from 'lucide-react';

import { Segmented } from '@/components/app/Segmented';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/features/access/accessContext';
import type { PhotoMeta } from '@/features/photos/api';
import { CompareViewer } from '@/features/photos/CompareViewer';
import {
  buildPairs,
  fullPairs,
  groupByDay,
  MAX_PHOTOS_PER_PROCESS,
  PHASE_LABELS,
  uploadedLine,
} from '@/features/photos/model';
import { PhotoGallery } from '@/features/photos/PhotoGallery';
import { PhotoThumb, usePhotoThumbs } from '@/features/photos/PhotoThumb';
import { PhotoUploadSheet, type UploadPreset } from '@/features/photos/PhotoUploadSheet';
import type { ProcessDetail, ProjectDetail } from '@/features/project/api';
import { format } from 'date-fns';

type View = 'pairs' | 'all';
const VIEW_OPTIONS = [
  { value: 'pairs', label: '전후 짝' },
  { value: 'all', label: '모든 사진' },
] as const;

/** 공정 상세의 시공 사진: 장소별 전후 짝 카드 / 올린 날짜별 모든 사진 */
export function ProcessPhotos({ project, process }: { project: ProjectDetail; process: ProcessDetail }) {
  const { canEdit } = useAccess();
  const photos = process.process_photos;
  const [view, setView] = useState<View>('pairs');
  const [upload, setUpload] = useState<UploadPreset | null>(null);
  const [comparing, setComparing] = useState<number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const thumbs = usePhotoThumbs(photos.length > 0);

  const pairs = useMemo(() => buildPairs(photos), [photos]);
  const complete = useMemo(() => fullPairs(pairs), [pairs]);
  const days = useMemo(() => groupByDay(photos), [photos]);
  const latestFirst = useMemo(() => days.flatMap((d) => d.photos), [days]);
  const counts = (['before', 'during', 'after'] as const)
    .map((ph) => [ph, photos.filter((p) => p.phase === ph).length] as const)
    .filter(([, n]) => n > 0)
    .map(([ph, n]) => `${PHASE_LABELS[ph]} ${n}장`)
    .join(' · ');
  const full = photos.length >= MAX_PHOTOS_PER_PROCESS;

  const open = (photo: PhotoMeta) => {
    const pairIndex = complete.findIndex((p) => p.before.id === photo.id || p.after.id === photo.id);
    if (view === 'pairs' && pairIndex >= 0) setComparing(pairIndex);
    else setViewing(latestFirst.findIndex((p) => p.id === photo.id));
  };
  const viewerPhotos = useMemo(
    () => latestFirst.map((p) => ({ ...p, processName: process.name })),
    [latestFirst, process.name],
  );
  const thumbLabel = (p: PhotoMeta) =>
    `${p.place} ${PHASE_LABELS[p.phase]} 사진, ${uploadedLine(p)}${p.memo ? `, 메모 ${p.memo}` : ''}`;

  return (
    <section aria-labelledby="photos-title" className="space-y-3 pt-2">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 id="photos-title" className="text-[17px] font-semibold">
            시공 사진
          </h2>
          <p className="text-[13px] text-muted-foreground">
            {photos.length === 0
              ? '공사 전 사진을 남겨 두면 끝난 뒤 전후를 비교할 수 있어요'
              : `${counts} · 전후 짝 ${complete.length}쌍`}
          </p>
        </div>
        {canEdit && photos.length > 0 && (
          <Button
            variant="text"
            disabled={full}
            onClick={() => setUpload({ phase: 'before', place: '' })}
            className="shrink-0"
          >
            <Plus className="size-4" aria-hidden />
            사진 추가
          </Button>
        )}
      </div>

      {photos.length === 0 ? (
        canEdit && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setUpload({ phase: 'before', place: '' })}
          >
            <Camera className="size-4" aria-hidden />
            시공 사진 추가
          </Button>
        )
      ) : (
        <>
          <Segmented ariaLabel="사진 보기 방식" value={view} onValueChange={setView} options={VIEW_OPTIONS} />

          {view === 'pairs' ? (
            pairs.length === 0 ? (
              <p className="rounded-xl bg-secondary px-4 py-3 text-[14px] text-muted-foreground">
                공사 전·후 사진이 아직 없어요. 공사 중 사진은 '모든 사진'에서 볼 수 있어요
              </p>
            ) : (
              <ul className="space-y-3" aria-label="장소별 전후 사진">
                {pairs.map((pair) => (
                  <li key={pair.place} className="rounded-2xl border bg-card p-3.5">
                    <div className="mb-2.5 flex items-baseline gap-2">
                      <h3 className="text-[16px] font-bold">{pair.place}</h3>
                      <span className="text-[12px] text-muted-foreground">
                        {[pair.before, pair.after]
                          .filter((p): p is PhotoMeta => !!p)
                          .map((p) => format(new Date(p.created_at), 'M/d'))
                          .join(' → ')}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['before', 'after'] as const).map((phase) => {
                        const p = pair[phase];
                        return (
                          <div key={phase} className="min-w-0 space-y-1.5">
                            {p ? (
                              <PhotoThumb
                                photo={p}
                                thumb={thumbs?.[p.id]}
                                label={thumbLabel(p)}
                                onOpen={() => open(p)}
                              />
                            ) : canEdit ? (
                              <button
                                type="button"
                                disabled={full}
                                onClick={() => setUpload({ phase, place: pair.place })}
                                className="press flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-dashed border-input bg-card text-[13px] font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Plus className="size-5" aria-hidden />
                                {PHASE_LABELS[phase]} 사진 추가
                              </button>
                            ) : (
                              <div className="grid aspect-square w-full place-items-center rounded-lg bg-secondary text-[13px] text-muted-foreground">
                                {PHASE_LABELS[phase]} 사진 없음
                              </div>
                            )}
                            {p && (
                              <>
                                {p.memo && (
                                  <p className="line-clamp-2 text-[13px] leading-[18px]">{p.memo}</p>
                                )}
                                <p className="text-[12px] leading-4 text-muted-foreground">
                                  {uploadedLine(p)}
                                </p>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <div className="space-y-4">
              {days.map((d) => (
                <section key={d.day} aria-label={`${d.label} 올린 사진`}>
                  <h3 className="mb-2 text-[14px] font-semibold">
                    {d.label} <span className="font-normal text-muted-foreground">· {d.photos.length}장</span>
                  </h3>
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {d.photos.map((p) => (
                      <li key={p.id} className="min-w-0">
                        <PhotoThumb
                          photo={p}
                          thumb={thumbs?.[p.id]}
                          label={thumbLabel(p)}
                          onOpen={() => open(p)}
                        />
                        <p className="mt-1 truncate text-[12px] leading-4">
                          {p.place}{' '}
                          <span className="text-muted-foreground">
                            {format(new Date(p.created_at), 'HH:mm')}
                          </span>
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <PhotoUploadSheet
        projectId={project.id}
        process={process}
        preset={upload}
        onOpenChange={(o) => !o && setUpload(null)}
      />
      <CompareViewer
        processName={process.name}
        pairs={complete}
        thumbs={thumbs}
        index={comparing}
        onIndexChange={setComparing}
      />
      <PhotoGallery project={project} photos={viewerPhotos} index={viewing} onIndexChange={setViewing} />
    </section>
  );
}
