import { useRef, useState, type PointerEvent } from 'react';
import { ChevronRight, MoreVertical } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { RecentProject } from '@/features/access/storage';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { formatShortDate } from '@/lib/format';
import { formatCode } from '@/lib/shareCode';
import { cn } from '@/lib/utils';

const DELETE_WIDTH = 88; // 밀었을 때 드러나는 삭제 버튼 폭(px)

type RecentListProps = {
  items: RecentProject[];
  onOpen: (code: string) => void;
  onRemove: (code: string) => void;
  disabled?: boolean;
};

function titleOf(item: RecentProject) {
  const name = item.apartmentName ?? '우리집 견적서';
  return item.areaPyeong ? `${name} · ${item.areaPyeong}평` : name;
}

/** 최근 견적서 목록(5.1): 모바일은 왼쪽으로 밀어 삭제, 데스크톱은 더보기 메뉴 */
export function RecentList({ items, onOpen, onRemove, disabled }: RecentListProps) {
  const isDesktop = useIsDesktop();
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card" aria-label="최근 견적서">
      {items.map((item) =>
        isDesktop ? (
          <DesktopRow key={item.code} item={item} onOpen={onOpen} onRemove={onRemove} disabled={disabled} />
        ) : (
          <SwipeRow key={item.code} item={item} onOpen={onOpen} onRemove={onRemove} disabled={disabled} />
        ),
      )}
    </ul>
  );
}

type RowProps = {
  item: RecentProject;
  onOpen: (code: string) => void;
  onRemove: (code: string) => void;
  disabled?: boolean;
};

function RowText({ item }: { item: RecentProject }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-medium">{titleOf(item)}</span>
      <span className="block text-[13px] text-muted-foreground">
        <span className="money">{formatCode(item.code)}</span> ·{' '}
        {formatShortDate(new Date(item.lastOpenedAt))} 접속
      </span>
    </span>
  );
}

function DesktopRow({ item, onOpen, onRemove, disabled }: RowProps) {
  return (
    <li className="flex items-center gap-1 pr-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onOpen(item.code)}
        className="press-row flex min-h-14 flex-1 items-center px-4 py-3 text-left hover:bg-accent disabled:opacity-50"
      >
        <RowText item={item} />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="icon" aria-label={`${formatCode(item.code)} 더보기`}>
            <MoreVertical className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={() => onRemove(item.code)}>
            목록에서 삭제
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function SwipeRow({ item, onOpen, onRemove, disabled }: RowProps) {
  const [offset, setOffset] = useState(0); // 0 또는 음수(왼쪽으로 민 거리)
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; base: number } | null>(null);
  const moved = useRef(false);

  const onPointerDown = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY, base: offset };
    moved.current = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (!moved.current && Math.abs(dx) < 8) return;
    if (!moved.current && Math.abs(dy) > Math.abs(dx)) {
      start.current = null; // 세로 스크롤이면 스와이프 취소
      return;
    }
    moved.current = true;
    setDragging(true);
    setOffset(Math.max(-DELETE_WIDTH, Math.min(0, start.current.base + dx)));
  };
  const onPointerUp = () => {
    if (moved.current) setOffset((o) => (o < -DELETE_WIDTH / 2 ? -DELETE_WIDTH : 0));
    start.current = null;
    setDragging(false);
  };

  return (
    <li className="relative">
      <button
        type="button"
        onClick={() => onRemove(item.code)}
        onFocus={() => setOffset(-DELETE_WIDTH)}
        onBlur={() => setOffset(0)}
        aria-label={`${formatCode(item.code)} 목록에서 삭제`}
        className={cn(
          'absolute inset-y-0 right-0 flex items-center justify-center bg-destructive active:brightness-90 text-[15px] font-semibold text-destructive-foreground',
          offset === 0 && !dragging && 'opacity-0',
        )}
        style={{ width: DELETE_WIDTH }}
      >
        삭제
      </button>
      <button
        type="button"
        disabled={disabled}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => {
          if (moved.current) return; // 밀기 동작 뒤 클릭은 무시
          if (offset !== 0) setOffset(0);
          else onOpen(item.code);
        }}
        className={cn(
          'relative flex min-h-14 w-full touch-pan-y items-center gap-2 bg-card px-4 py-3 text-left hover:bg-accent/40 active:bg-accent disabled:opacity-50',
          !dragging && 'transition-transform duration-200',
        )}
        style={{ transform: `translateX(${offset}px)` }}
      >
        <RowText item={item} />
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );
}
