import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, X } from 'lucide-react';

import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/features/access/accessContext';
import {
  dataUrl,
  FileRejectedError,
  formatBytes,
  prepareFile,
  type PreparedFile,
} from '@/features/files/prepare';
import { photosAdded } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import { insertPhotos, photoThumbsKey } from '@/features/photos/api';
import {
  buildPairs,
  MAX_PHOTOS_PER_PROCESS,
  PHASE_LABELS,
  PHOTO_MEMO_MAX,
  placeChoices,
  uploadedDay,
} from '@/features/photos/model';
import { PhaseField, PlaceField } from '@/features/photos/PhotoFields';
import { usePhotoThumbs } from '@/features/photos/PhotoThumb';
import type { ProcessDetail } from '@/features/project/api';
import { projectQueryKey } from '@/features/project/useProject';
import { notify, notifyError } from '@/lib/toast';
import type { PhotoPhase } from '@/types/database';

export type UploadPreset = { phase: PhotoPhase; place: string };

const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);
let seq = 0;

/** 시공 사진 올리기: 사진 고르기 → 시점 → 장소 → 메모. 사진은 고르는 즉시 줄인다 */
export function PhotoUploadSheet({
  projectId,
  process,
  preset,
  onOpenChange,
}: {
  projectId: string;
  process: ProcessDetail;
  /** 열 때 미리 고를 값(null이면 닫힘) */
  preset: UploadPreset | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ResponsiveSheet
      open={preset !== null}
      onOpenChange={onOpenChange}
      title="시공 사진 추가"
      description={`${process.name} 공정`}
    >
      {preset && (
        <UploadForm
          key={`${preset.phase}-${preset.place}`}
          projectId={projectId}
          process={process}
          preset={preset}
          onDone={() => onOpenChange(false)}
        />
      )}
    </ResponsiveSheet>
  );
}

function UploadForm({
  projectId,
  process,
  preset,
  onDone,
}: {
  projectId: string;
  process: ProcessDetail;
  preset: UploadPreset;
  onDone: () => void;
}) {
  const { client, code, nickname } = useAccess();
  const queryClient = useQueryClient();
  const log = useChangeLog();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<(PreparedFile & { key: string })[]>([]);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<PhotoPhase>(preset.phase);
  const [place, setPlace] = useState(preset.place);
  const [memo, setMemo] = useState('');
  const thumbs = usePhotoThumbs(process.process_photos.length > 0);
  const room = MAX_PHOTOS_PER_PROCESS - process.process_photos.length - files.length;
  const before =
    phase === 'after'
      ? buildPairs(process.process_photos).find((p) => p.place === place.trim())?.before
      : null;
  const saved = files.reduce((n, f) => n + f.originalSize, 0);
  const size = files.reduce((n, f) => n + f.size, 0);

  const onPick = async (list: FileList | null) => {
    const picked = [...(list ?? [])];
    if (inputRef.current) inputRef.current.value = '';
    if (picked.length === 0) return;
    if (picked.length > room)
      notifyError(`공정 하나에 ${MAX_PHOTOS_PER_PROCESS}장까지예요. 앞의 ${Math.max(0, room)}장만 추가해요`);
    setBusy(true);
    const ready: (PreparedFile & { key: string })[] = [];
    for (const file of picked.slice(0, Math.max(0, room))) {
      try {
        if (!isImage(file)) throw new FileRejectedError(`${file.name}: 사진만 올릴 수 있어요`);
        ready.push({ ...(await prepareFile(file)), key: `p-${(seq += 1)}` });
      } catch (e) {
        notifyError(e instanceof FileRejectedError ? e.message : `${file.name}: 사진을 읽지 못했어요`);
      }
    }
    setBusy(false);
    setFiles((f) => [...f, ...ready]);
  };

  const save = useMutation({
    mutationFn: async () => {
      const target = {
        projectId,
        processId: process.id,
        phase,
        place: place.trim(),
        memo: memo.trim() || null,
        nickname,
      };
      await insertPhotos(client, target, files);
      await log(projectId, photosAdded(process.name, target.place, phase, files.length, target.memo));
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: projectQueryKey(code) }),
        queryClient.invalidateQueries({ queryKey: photoThumbsKey(code) }),
      ]);
      notify(`${place.trim()} ${PHASE_LABELS[phase]} 사진 ${files.length}장을 올렸어요`);
      onDone();
    },
    onError: async () => {
      // 일부만 올라갔을 수 있으니 목록을 다시 불러온다
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      notifyError('사진을 올리지 못했어요. 연결을 확인하고 다시 시도해 주세요');
    },
  });

  const canSave = files.length > 0 && place.trim() !== '' && !busy;

  return (
    <div className="space-y-5 pb-2">
      <div className="space-y-2">
        <ul className="flex flex-wrap gap-2" aria-label="고른 사진">
          {files.map((f) => (
            <li key={f.key} className="relative size-20">
              <img
                src={dataUrl('image/jpeg', f.thumb ?? f.data)}
                alt={f.name}
                className="size-full rounded-lg border object-cover"
              />
              <button
                type="button"
                aria-label={`${f.name} 빼기`}
                onClick={() => setFiles((list) => list.filter((x) => x.key !== f.key))}
                className="press absolute -top-2 -right-2 grid size-7 place-items-center rounded-full border bg-card shadow-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              disabled={busy || room <= 0}
              onClick={() => inputRef.current?.click()}
              className="press grid size-20 place-items-center rounded-lg border-[1.5px] border-dashed border-input bg-card text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              aria-label="사진 고르기"
            >
              {busy ? (
                <Loader2 className="size-6 animate-spin" aria-hidden />
              ) : (
                <Plus className="size-6" aria-hidden />
              )}
            </button>
          </li>
        </ul>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void onPick(e.target.files)}
        />
        <p className="text-[13px] text-muted-foreground" aria-live="polite">
          {busy
            ? '사진 줄이는 중…'
            : files.length === 0
              ? '여러 장을 한 번에 고를 수 있어요. 사진은 자동으로 줄여 저장해요'
              : `${files.length}장 · ${formatBytes(saved)} → ${formatBytes(size)}로 줄였어요`}
        </p>
      </div>

      <PhaseField value={phase} onChange={setPhase} />
      <PlaceField value={place} onChange={setPlace} choices={placeChoices(process.process_photos)} />

      {before && (
        <div className="flex items-center gap-3 rounded-xl bg-secondary p-3">
          {thumbs?.[before.id] && (
            <img
              src={dataUrl('image/jpeg', thumbs[before.id]!)}
              alt=""
              className="size-12 shrink-0 rounded-md object-cover"
            />
          )}
          <p className="min-w-0 text-[14px]">
            <span className="font-semibold">
              {before.place} 공사 전 사진({uploadedDay(before.created_at)})과 짝지어
            </span>{' '}
            나란히 비교할 수 있어요
          </p>
        </div>
      )}

      <div>
        <label htmlFor="photo-memo" className="mb-1.5 block text-[15px] font-semibold">
          메모 <span className="font-normal text-muted-foreground">(선택)</span>
        </label>
        <Textarea
          id="photo-memo"
          rows={3}
          maxLength={PHOTO_MEMO_MAX}
          placeholder="예: 북쪽 벽 곰팡이 제거 후 방습지 시공"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
        {files.length > 1 && (
          <p className="mt-1 text-[12px] text-muted-foreground">
            고른 사진 {files.length}장에 같은 메모가 붙어요. 사진별로는 올린 뒤 고칠 수 있어요
          </p>
        )}
      </div>

      <Button disabled={!canSave} loading={save.isPending} onClick={() => save.mutate()}>
        {files.length === 0
          ? '사진을 골라 주세요'
          : place.trim() === ''
            ? '장소를 골라 주세요'
            : `${PHASE_LABELS[phase]} 사진 ${files.length}장 저장`}
      </Button>
    </div>
  );
}
