import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, FileText, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/components/ui/button';
import { useAccess } from '@/features/access/accessContext';
import { fetchFileData, fileDataKey, type QuoteFileMeta } from '@/features/files/api';
import { base64ToBytes, dataUrl, formatBytes } from '@/features/files/prepare';
import { cn } from '@/lib/utils';

type FileViewerProps = {
  files: QuoteFileMeta[];
  /** 열린 파일 위치(null이면 닫힘) */
  index: number | null;
  onIndexChange: (index: number | null) => void;
};

/**
 * 첨부파일 뷰어: 내려받지 않고 화면 안에서 연다.
 * 사진은 화면 맞춤 ↔ 확대(두 번 탭·확대 버튼), PDF는 모든 쪽을 세로로 그린다. 좌우 버튼·방향키로 넘긴다.
 */
export function FileViewer({ files, index, onIndexChange }: FileViewerProps) {
  const file = index === null ? null : (files[index] ?? null);
  const [zoomed, setZoomed] = useState(false);
  const go = (delta: number) => {
    if (index === null) return;
    const next = index + delta;
    if (next >= 0 && next < files.length) {
      setZoomed(false);
      onIndexChange(next);
    }
  };

  return (
    <DialogPrimitive.Root
      open={file !== null}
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
          {file && (
            <>
              <header className="flex items-center gap-2 px-2 pt-[env(safe-area-inset-top)]">
                <div className="min-w-0 flex-1 px-2 py-3">
                  <DialogPrimitive.Title className="truncate text-[15px] font-semibold">
                    {file.name}
                  </DialogPrimitive.Title>
                  {file.memo && <p className="mt-0.5 text-[13px] text-white/90">{file.memo}</p>}
                  <p className="text-[12px] text-white/70">
                    {index! + 1} / {files.length} · {formatBytes(file.size)}
                    {file.pages ? ` · ${file.pages}쪽` : ''}
                  </p>
                </div>
                <Button
                  variant="icon"
                  className="text-white hover:bg-white/10"
                  aria-label={zoomed ? '화면에 맞추기' : '확대'}
                  onClick={() => setZoomed(!zoomed)}
                >
                  {zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
                </Button>
                <DialogPrimitive.Close asChild>
                  <Button variant="icon" className="text-white hover:bg-white/10" aria-label="닫기">
                    <X className="size-6" />
                  </Button>
                </DialogPrimitive.Close>
              </header>

              <div className="relative min-h-0 flex-1">
                <FileBody key={file.id} file={file} zoomed={zoomed} onToggleZoom={() => setZoomed(!zoomed)} />
                {files.length > 1 && (
                  <>
                    <NavButton side="left" disabled={index === 0} onClick={() => go(-1)} />
                    <NavButton side="right" disabled={index === files.length - 1} onClick={() => go(1)} />
                  </>
                )}
              </div>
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
      aria-label={side === 'left' ? '이전 파일' : '다음 파일'}
      className={cn(
        'press absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-0',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Icon className="size-6" aria-hidden />
    </button>
  );
}

function FileBody({
  file,
  zoomed,
  onToggleZoom,
}: {
  file: QuoteFileMeta;
  zoomed: boolean;
  onToggleZoom: () => void;
}) {
  const { client, code } = useAccess();
  const query = useQuery({
    queryKey: fileDataKey(code, file.id),
    queryFn: () => fetchFileData(client, file.id),
    staleTime: Infinity, // 파일은 바뀌지 않는다(지우고 다시 올림)
    gcTime: 5 * 60_000,
  });

  if (query.isError) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div>
          <FileText className="mx-auto size-10 text-white/60" aria-hidden />
          <p className="mt-3">파일을 불러오지 못했어요</p>
          <Button variant="outline" className="mt-4 text-foreground" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      </div>
    );
  }
  if (!query.data) return <Spinner label="파일을 불러오는 중" />;

  return file.mime === 'application/pdf' ? (
    <PdfPages data={query.data} zoomed={zoomed} />
  ) : (
    <div
      className={cn('h-full overflow-auto overscroll-contain', !zoomed && 'grid place-items-center p-2')}
      onDoubleClick={onToggleZoom}
    >
      <img
        src={dataUrl(file.mime, query.data)}
        alt={file.name}
        className={cn(zoomed ? 'max-w-none' : 'max-h-full max-w-full object-contain')}
        style={zoomed && file.width ? { width: Math.max(file.width, 1200) } : undefined}
        draggable={false}
      />
    </div>
  );
}

function Spinner({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center" role="status">
      <Loader2 className="size-8 animate-spin text-white/70" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** PDF 모든 쪽을 화면 폭(확대 시 2배)으로 그린다 */
function PdfPages({ data, zoomed }: { data: string; zoomed: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let close: (() => Promise<void>) | null = null;
    const box = boxRef.current!;
    (async () => {
      try {
        const pdf = await import('@/features/files/pdf');
        const opened = await pdf.openPdf(base64ToBytes(data));
        close = opened.close;
        if (cancelled) return;
        setPages(opened.doc.numPages);
        const width = Math.min(box.clientWidth - 16, 900) * (zoomed ? 2 : 1);
        const canvases = box.querySelectorAll('canvas');
        for (let i = 1; i <= opened.doc.numPages && !cancelled; i += 1) {
          // 쪽 수를 알고 나서 캔버스가 그려질 때까지 기다린다
          let canvas = canvases[i - 1] ?? box.querySelectorAll('canvas')[i - 1];
          for (let t = 0; !canvas && t < 20; t += 1) {
            await new Promise((r) => requestAnimationFrame(r));
            canvas = box.querySelectorAll('canvas')[i - 1];
          }
          if (canvas) await pdf.renderPdfPage(opened.doc, i, canvas, width);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      void close?.();
    };
  }, [data, zoomed]);

  return (
    <div ref={boxRef} className="h-full overflow-auto overscroll-contain px-2 pb-6">
      {failed && <p className="pt-10 text-center">PDF를 열지 못했어요</p>}
      {pages === null && !failed && <Spinner label="PDF를 여는 중" />}
      <div className={cn('mx-auto flex flex-col items-center gap-3', zoomed && 'items-start')}>
        {Array.from({ length: pages ?? 0 }, (_, i) => (
          <canvas key={i} aria-label={`${i + 1}쪽`} role="img" className="bg-white shadow-lg" />
        ))}
      </div>
    </div>
  );
}
