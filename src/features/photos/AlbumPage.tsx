import { useMemo, useState } from 'react';
import { Camera } from 'lucide-react';
import { format } from 'date-fns';

import { AppBar } from '@/components/app/AppBar';
import { CardSkeleton } from '@/components/app/CardSkeleton';
import { EmptyState } from '@/components/app/EmptyState';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import {
  buildPairs,
  fullPairs,
  groupByDay,
  PHASE_LABELS,
  uploadedDay,
  uploadedLine,
} from '@/features/photos/model';
import { PhotoGallery } from '@/features/photos/PhotoGallery';
import { PhotoThumb, usePhotoThumbs } from '@/features/photos/PhotoThumb';
import type { ViewerPhoto } from '@/features/photos/PhotoViewer';
import { useProject } from '@/features/project/useProject';
import { cn } from '@/lib/utils';

const ALL = 'all';

/** 현장 앨범 /album: 모든 공정의 시공 사진을 올린 날짜별로 모아 본다 */
export function AlbumPage() {
  const project = useProject().data;
  const [filter, setFilter] = useState<string>(ALL);
  const [viewing, setViewing] = useState<number | null>(null);

  const all: ViewerPhoto[] = useMemo(
    () =>
      (project?.project_processes ?? []).flatMap((proc) =>
        proc.process_photos.map((p) => ({ ...p, processName: proc.name })),
      ),
    [project],
  );
  const thumbs = usePhotoThumbs(all.length > 0);
  const processes = (project?.project_processes ?? [])
    .filter((p) => p.process_photos.length > 0)
    .sort((a, b) => a.sort_order - b.sort_order);
  const shown = filter === ALL ? all : all.filter((p) => p.process_id === filter);
  const days = useMemo(() => groupByDay(shown), [shown]);
  const flat = useMemo(() => days.flatMap((d) => d.photos), [days]);
  const pairCount = (project?.project_processes ?? []).reduce(
    (n, proc) => n + fullPairs(buildPairs(proc.process_photos)).length,
    0,
  );
  const first = all.reduce<string | null>(
    (m, p) => (m === null || p.created_at < m ? p.created_at : m),
    null,
  );
  const last = all.reduce<string | null>((m, p) => (m === null || p.created_at > m ? p.created_at : m), null);

  return (
    <>
      <AppBar title="현장 앨범" />
      <OfflineBanner />
      <main className="space-y-4 px-4 pt-4 pb-16">
        {!project ? (
          <CardSkeleton count={2} />
        ) : all.length === 0 ? (
          <EmptyState
            icon={Camera}
            message="아직 올린 시공 사진이 없어요. 공정 상세에서 공사 전 사진부터 남겨 보세요"
          />
        ) : (
          <>
            <div className="rounded-2xl border bg-card px-4 py-3.5">
              <p className="text-[15px] font-bold">
                사진 {all.length}장 · 전후 짝 {pairCount}쌍
              </p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                공정 {processes.length}곳 ·{' '}
                {first && last && `${uploadedDay(first)} ~ ${uploadedDay(last)} 올림`}
              </p>
            </div>

            <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="공정별로 보기">
              {[
                { id: ALL, name: '전체', n: all.length },
                ...processes.map((p) => ({ id: p.id, name: p.name, n: p.process_photos.length })),
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={filter === c.id}
                  onClick={() => setFilter(c.id)}
                  className={cn(
                    'h-10 shrink-0 rounded-full border px-3.5 text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    filter === c.id
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-card',
                  )}
                >
                  {c.name} {c.n}
                </button>
              ))}
            </div>

            {days.map((d) => (
              <section key={d.day} aria-label={`${d.label} 올린 사진`}>
                <h2 className="mb-2 text-[15px] font-bold">
                  {d.label} <span className="font-normal text-muted-foreground">· {d.photos.length}장</span>
                </h2>
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {d.photos.map((p) => (
                    <li key={p.id} className="min-w-0">
                      <PhotoThumb
                        photo={p}
                        thumb={thumbs?.[p.id]}
                        label={`${p.processName} ${p.place} ${PHASE_LABELS[p.phase]} 사진, ${uploadedLine(p)}${p.memo ? `, 메모 ${p.memo}` : ''}`}
                        onOpen={() => setViewing(flat.findIndex((x) => x.id === p.id))}
                      />
                      <p className="mt-1 truncate text-[12px] leading-4">
                        {p.processName} · {p.place}
                      </p>
                      <p className="text-[11px] leading-4 text-muted-foreground">
                        {format(new Date(p.created_at), 'HH:mm')} 올림
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
      {project && <PhotoGallery project={project} photos={flat} index={viewing} onIndexChange={setViewing} />}
    </>
  );
}
