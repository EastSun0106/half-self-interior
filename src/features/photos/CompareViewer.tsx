import { useRef, useState } from 'react';
import { ChevronsLeftRight, X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/components/ui/button';
import { dataUrl } from '@/features/files/prepare';
import type { PhotoMeta } from '@/features/photos/api';
import { uploadedAt, uploadedDay } from '@/features/photos/model';
import { Spinner } from '@/features/photos/PhotoViewer';
import { usePhotoData } from '@/features/photos/usePhotoData';
import { cn } from '@/lib/utils';

export type ComparePair = { place: string; before: PhotoMeta; after: PhotoMeta };

/** 전후 비교: 가운데 선을 좌우로 밀어 같은 자리의 공사 전(왼쪽)·후(오른쪽)를 겹쳐 본다 */
export function CompareViewer({
  processName,
  pairs,
  thumbs,
  index,
  onIndexChange,
}: {
  processName: string;
  pairs: ComparePair[];
  thumbs: Record<string, string | null> | undefined;
  index: number | null;
  onIndexChange: (index: number | null) => void;
}) {
  const pair = index === null ? null : (pairs[index] ?? null);
  const [pos, setPos] = useState(50);
  const pick = (i: number) => {
    setPos(50);
    onIndexChange(i);
  };

  return (
    <DialogPrimitive.Root open={pair !== null} onOpenChange={(open) => !open && onIndexChange(null)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white outline-none"
          aria-describedby={undefined}
        >
          {pair && (
            <>
              <header className="flex items-start gap-1 px-2 pt-[env(safe-area-inset-top)]">
                <div className="min-w-0 flex-1 px-2 py-3">
                  <DialogPrimitive.Title className="truncate text-[16px] font-semibold">
                    {pair.place} · {processName} 전후 비교
                  </DialogPrimitive.Title>
                  <p className="mt-0.5 text-[13px] text-white/75">
                    {uploadedDay(pair.before.created_at)} → {uploadedDay(pair.after.created_at)} · 좌우로 밀어
                    비교
                  </p>
                </div>
                <DialogPrimitive.Close asChild>
                  <Button variant="icon" className="mt-1 text-white hover:bg-white/10" aria-label="닫기">
                    <X className="size-6" />
                  </Button>
                </DialogPrimitive.Close>
              </header>

              <Stage key={`${pair.before.id}-${pair.after.id}`} pair={pair} pos={pos} onPos={setPos} />

              <div className="px-4 pt-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={pos}
                  onChange={(e) => setPos(Number(e.target.value))}
                  aria-label="비교 위치(왼쪽 공사 전, 오른쪽 공사 후)"
                  className="h-8 w-full accent-white"
                />
              </div>

              <dl className="space-y-1.5 px-4 pt-1 text-[14px] leading-5">
                {[pair.before, pair.after].map((p) => (
                  <div key={p.id} className="flex gap-3">
                    <dt className="w-14 shrink-0 text-white/70">
                      {p.phase === 'before' ? '공사 전' : '공사 후'}
                    </dt>
                    <dd className="min-w-0">
                      {p.memo ?? <span className="text-white/60">메모 없음</span>}
                      <span className="block text-[12px] text-white/60">
                        {uploadedAt(p.created_at)} 올림{p.created_by ? ` · ${p.created_by}` : ''}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>

              {pairs.length > 1 && (
                <div className="mt-auto flex gap-2 overflow-x-auto px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">
                  {pairs.map((p, i) => (
                    <button
                      key={p.place}
                      type="button"
                      aria-pressed={i === index}
                      onClick={() => pick(i)}
                      className={cn(
                        'w-24 shrink-0 overflow-hidden rounded-xl border-2 bg-neutral-900 text-left outline-none focus-visible:ring-2 focus-visible:ring-white',
                        i === index ? 'border-white' : 'border-transparent',
                      )}
                    >
                      <span className="grid h-14 grid-cols-2">
                        {[p.before, p.after].map((ph) =>
                          thumbs?.[ph.id] ? (
                            <img
                              key={ph.id}
                              src={dataUrl('image/jpeg', thumbs[ph.id]!)}
                              alt=""
                              className="size-full object-cover"
                            />
                          ) : (
                            <span key={ph.id} className="bg-neutral-800" />
                          ),
                        )}
                      </span>
                      <span className="block truncate px-2 py-1.5 text-[13px] font-semibold">{p.place}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** 두 사진을 겹쳐 놓고 공사 전 사진을 pos%까지만 보인다. 끌어서 선을 옮긴다 */
function Stage({ pair, pos, onPos }: { pair: ComparePair; pos: number; onPos: (v: number) => void }) {
  const before = usePhotoData(pair.before.id);
  const after = usePhotoData(pair.after.id);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const move = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    onPos(Math.round(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100))));
  };

  if (before.isError || after.isError) {
    return <p className="grid flex-1 place-items-center px-6 text-center">사진을 불러오지 못했어요</p>;
  }
  if (!before.data || !after.data) {
    return (
      <div className="min-h-0 flex-1">
        <Spinner />
      </div>
    );
  }
  return (
    <div
      ref={box}
      className="relative min-h-[240px] flex-1 touch-none overflow-hidden bg-black select-none"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && move(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <img
        src={dataUrl(pair.after.mime, after.data)}
        alt={`${pair.place} 공사 후`}
        className="absolute inset-0 size-full object-cover"
        draggable={false}
      />
      <img
        src={dataUrl(pair.before.mime, before.data)}
        alt={`${pair.place} 공사 전`}
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        draggable={false}
      />
      <div
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white"
        style={{ left: `${pos}%` }}
        aria-hidden
      />
      <div
        className="absolute top-1/2 grid size-10 -translate-1/2 place-items-center rounded-full bg-white text-neutral-900 shadow-lg"
        style={{ left: `${pos}%` }}
        aria-hidden
      >
        <ChevronsLeftRight className="size-5" />
      </div>
      <span className="absolute top-2.5 left-2.5 rounded-full bg-neutral-900/85 px-2.5 py-1 text-[13px] font-bold">
        공사 전 {uploadedDay(pair.before.created_at)}
      </span>
      <span className="absolute top-2.5 right-2.5 rounded-full bg-primary px-2.5 py-1 text-[13px] font-bold text-primary-foreground">
        공사 후 {uploadedDay(pair.after.created_at)}
      </span>
    </div>
  );
}
