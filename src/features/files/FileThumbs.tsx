import { useQuery } from '@tanstack/react-query';
import { FileText, ImageIcon, X } from 'lucide-react';

import { useAccess } from '@/features/access/accessContext';
import { fetchThumbs, fileThumbsKey, type QuoteFileMeta } from '@/features/files/api';
import { dataUrl } from '@/features/files/prepare';
import { cn } from '@/lib/utils';

export type ThumbItem = {
  key: string;
  name: string;
  isPdf: boolean;
  pages?: number | null;
  /** base64 JPEG */
  thumb: string | null | undefined;
  /** 아직 저장 전(새로 고른 파일) */
  pending?: boolean;
  memo?: string | null;
};

/** 저장된 첨부파일 → 썸네일 칸(썸네일은 견적별로 한 번에 가져온다) */
export function useSavedThumbs(quoteId: string | undefined, files: QuoteFileMeta[]): ThumbItem[] {
  const { client, code } = useAccess();
  const ids = files.map((f) => f.id).join(',');
  const query = useQuery({
    queryKey: [...fileThumbsKey(code, quoteId ?? ''), ids],
    queryFn: () => fetchThumbs(client, quoteId!),
    enabled: quoteId !== undefined && files.length > 0,
    staleTime: Infinity,
  });
  return files.map((f) => ({
    key: f.id,
    name: f.name,
    isPdf: f.mime === 'application/pdf',
    pages: f.pages,
    memo: f.memo,
    thumb: query.data?.[f.id],
  }));
}

/** 썸네일 격자. onRemove가 있으면 각 칸에 삭제 버튼 */
export function ThumbGrid({
  items,
  onOpen,
  onRemove,
}: {
  items: ThumbItem[];
  onOpen?: (index: number) => void;
  onRemove?: (index: number) => void;
}) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="첨부파일">
      {items.map((item, i) => (
        <li key={item.key} className="relative">
          <button
            type="button"
            onClick={() => onOpen?.(i)}
            disabled={!onOpen}
            aria-label={`${item.name} 열기`}
            className={cn(
              'press relative block aspect-square w-full overflow-hidden rounded-lg border bg-secondary outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring',
              !onOpen && 'cursor-default',
            )}
          >
            {item.thumb ? (
              <img src={dataUrl('image/jpeg', item.thumb)} alt="" className="size-full object-cover" />
            ) : (
              <span className="grid size-full place-items-center text-muted-foreground">
                {item.isPdf ? (
                  <FileText className="size-7" aria-hidden />
                ) : (
                  <ImageIcon className="size-7" aria-hidden />
                )}
              </span>
            )}
            {item.isPdf && (
              <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                PDF{item.pages ? ` · ${item.pages}쪽` : ''}
              </span>
            )}
            {item.pending && (
              <span className="absolute top-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                새 파일
              </span>
            )}
          </button>
          {item.memo && (
            <p className="mt-1 line-clamp-2 text-[12px] leading-4 text-muted-foreground">{item.memo}</p>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(i)}
              aria-label={`${item.name} 삭제`}
              className="press absolute -top-2 -right-2 grid size-8 place-items-center rounded-full border bg-card shadow-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
