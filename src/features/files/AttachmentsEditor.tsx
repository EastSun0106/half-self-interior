import { useRef, useState } from 'react';
import { FileText, ImageIcon, Loader2, Paperclip, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { QuoteFileMeta } from '@/features/files/api';
import { FileViewer } from '@/features/files/FileViewer';
import { useSavedThumbs } from '@/features/files/FileThumbs';
import {
  ACCEPT,
  dataUrl,
  FileRejectedError,
  formatBytes,
  MAX_FILES,
  MEMO_MAX,
  prepareFile,
  type PreparedFile,
} from '@/features/files/prepare';
import { notify, notifyError } from '@/lib/toast';

export type PendingFile = PreparedFile & { key: string; memo: string };

/** 견적 폼의 첨부파일 변경분(추가·삭제·메모): 저장할 때 한 번에 반영한다 */
export function useAttachmentDraft(saved: QuoteFileMeta[]) {
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  // 저장된 파일의 메모 수정분(id → 새 메모)
  const [memos, setMemos] = useState<Record<string, string>>({});
  const memoChanges = saved
    .filter((f) => !removed.includes(f.id) && memos[f.id] !== undefined)
    .filter((f) => memos[f.id].trim() !== (f.memo ?? ''))
    .map((f) => ({ id: f.id, name: f.name, oldMemo: f.memo, memo: memos[f.id].trim() || null }));
  return {
    pending,
    removed,
    memos,
    memoChanges,
    changed: pending.length > 0 || removed.length > 0 || memoChanges.length > 0,
    add: (files: PendingFile[]) => setPending((p) => [...p, ...files]),
    removePending: (key: string) => setPending((p) => p.filter((f) => f.key !== key)),
    removeSaved: (id: string) => setRemoved((r) => [...r, id]),
    setPendingMemo: (key: string, memo: string) =>
      setPending((p) => p.map((f) => (f.key === key ? { ...f, memo } : f))),
    setSavedMemo: (id: string, memo: string) => setMemos((m) => ({ ...m, [id]: memo })),
  };
}

export type AttachmentDraft = ReturnType<typeof useAttachmentDraft>;

type Row = {
  key: string;
  name: string;
  isPdf: boolean;
  pages: number | null;
  size: number;
  thumb: string | null | undefined;
  memo: string;
  pending: boolean;
  onMemo: (v: string) => void;
  onRemove: () => void;
  onOpen?: () => void;
};

let seq = 0;

/** 견적 폼: 첨부파일(사진·PDF) 추가·삭제·파일별 메모. 사진은 고르는 즉시 줄여 둔다 */
export function AttachmentsEditor({
  quoteId,
  saved,
  draft,
}: {
  quoteId?: string;
  saved: QuoteFileMeta[];
  draft: AttachmentDraft;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const kept = saved.filter((f) => !draft.removed.includes(f.id));
  const thumbs = useSavedThumbs(quoteId, kept);
  const rows: Row[] = [
    ...kept.map((f, i) => ({
      key: f.id,
      name: f.name,
      isPdf: f.mime === 'application/pdf',
      pages: f.pages,
      size: f.size,
      thumb: thumbs[i]?.thumb,
      memo: draft.memos[f.id] ?? f.memo ?? '',
      pending: false,
      onMemo: (v: string) => draft.setSavedMemo(f.id, v),
      onRemove: () => draft.removeSaved(f.id),
      onOpen: () => setViewing(i),
    })),
    ...draft.pending.map((f) => ({
      key: f.key,
      name: f.name,
      isPdf: f.mime === 'application/pdf',
      pages: f.pages,
      size: f.size,
      thumb: f.thumb,
      memo: f.memo,
      pending: true,
      onMemo: (v: string) => draft.setPendingMemo(f.key, v),
      onRemove: () => draft.removePending(f.key),
    })),
  ];
  const room = MAX_FILES - rows.length;

  const onPick = async (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (inputRef.current) inputRef.current.value = '';
    if (files.length === 0) return;
    if (files.length > room)
      notifyError(`첨부파일은 견적 하나에 ${MAX_FILES}개까지예요. 앞의 ${room}개만 추가해요`);
    setBusy(true);
    const ready: PendingFile[] = [];
    let before = 0;
    let after = 0;
    for (const file of files.slice(0, Math.max(0, room))) {
      try {
        const p = await prepareFile(file);
        ready.push({ ...p, key: `new-${(seq += 1)}`, memo: '' });
        before += p.originalSize;
        after += p.size;
      } catch (e) {
        notifyError(e instanceof FileRejectedError ? e.message : `${file.name}: 파일을 읽지 못했어요`);
      }
    }
    setBusy(false);
    if (ready.length === 0) return;
    draft.add(ready);
    notify(
      after < before * 0.9
        ? `${ready.length}개 추가 · ${formatBytes(before)} → ${formatBytes(after)}로 줄였어요`
        : `${ready.length}개 추가했어요`,
    );
  };

  return (
    <section aria-labelledby="attachments-title" className="space-y-3">
      <div>
        <h2 id="attachments-title" className="text-[17px] font-semibold">
          첨부파일{' '}
          <span className="text-[14px] font-normal text-muted-foreground">
            {rows.length}/{MAX_FILES}
          </span>
        </h2>
        <p className="text-[13px] text-muted-foreground">
          견적서 사진·PDF. 사진은 자동으로 줄여 저장하고, 파일마다 메모를 남길 수 있어요
        </p>
      </div>
      {rows.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card" aria-label="첨부파일">
          {rows.map((r) => (
            <li key={r.key} className="flex items-start gap-3 p-3">
              <button
                type="button"
                onClick={r.onOpen}
                disabled={!r.onOpen}
                aria-label={`${r.name} 열기`}
                className="press relative size-16 shrink-0 overflow-hidden rounded-lg border bg-secondary outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              >
                {r.thumb ? (
                  <img src={dataUrl('image/jpeg', r.thumb)} alt="" className="size-full object-cover" />
                ) : (
                  <span className="grid size-full place-items-center text-muted-foreground">
                    {r.isPdf ? (
                      <FileText className="size-6" aria-hidden />
                    ) : (
                      <ImageIcon className="size-6" aria-hidden />
                    )}
                  </span>
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{r.name}</p>
                <p className="text-[12px] text-muted-foreground">
                  {r.pending && <span className="font-semibold text-primary">새 파일 · </span>}
                  {r.isPdf ? `PDF${r.pages ? ` ${r.pages}쪽` : ''} · ` : ''}
                  {formatBytes(r.size)}
                </p>
                <Input
                  value={r.memo}
                  onChange={(e) => r.onMemo(e.target.value)}
                  maxLength={MEMO_MAX}
                  placeholder="메모 (예: 거실 실측 기준, 2차 견적)"
                  aria-label={`${r.name} 메모`}
                  className="mt-1.5 h-10 text-[15px]"
                />
              </div>
              <Button
                type="button"
                variant="icon"
                className="-mt-1 -mr-1 shrink-0"
                onClick={r.onRemove}
                aria-label={`${r.name} 삭제`}
              >
                <X className="size-5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void onPick(e.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={busy || room <= 0}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Paperclip className="size-4" aria-hidden />
        )}
        {busy ? '사진 줄이는 중…' : room <= 0 ? `${MAX_FILES}개까지 올릴 수 있어요` : '사진·PDF 추가'}
      </Button>
      <FileViewer files={kept} index={viewing} onIndexChange={setViewing} />
    </section>
  );
}
