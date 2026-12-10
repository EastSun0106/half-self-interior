import { CalendarDays, MoreVertical, Paperclip, Phone } from 'lucide-react';

import { Card } from '@/components/app/Card';
import { VatTag } from '@/components/app/VatTag';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { quoteAmounts } from '@/features/main/summary';
import type { QuoteDetail } from '@/features/project/api';
import { parseDate } from '@/lib/dates';
import { formatDateRange, formatMoney, formatNumber, formatShortDate, telHref } from '@/lib/format';
import { cn } from '@/lib/utils';

type QuoteCardProps = {
  quote: QuoteDetail;
  selected: boolean;
  onSelect: () => void;
  onUnselect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  /** 읽기 전용 보기 시트 열기 */
  onView: () => void;
  /** false면(보기 전용 링크) 선택·수정·삭제를 숨기고 [보기]만 */
  canEdit?: boolean;
};

/** 일정 표시: 둘 다 / 하나만 / 없음 */
function dateText(quote: QuoteDetail) {
  const s = quote.start_date ? parseDate(quote.start_date) : null;
  const e = quote.end_date ? parseDate(quote.end_date) : null;
  if (s && e) return formatDateRange(s, e);
  if (s) return `${formatShortDate(s)} 착공`;
  if (e) return `${formatShortDate(e)} 완공`;
  return '일정 미정';
}

/** P5 견적 카드(5.5 2번) */
export function QuoteCard({
  quote,
  selected,
  onSelect,
  onUnselect,
  onEdit,
  onDelete,
  onView,
  canEdit = true,
}: QuoteCardProps) {
  const a = quoteAmounts(quote);
  const itemCount = quote.quote_items.length;

  return (
    <Card selected={selected} aria-label={`${quote.company_name} 견적`} role="article">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 truncate pt-1 text-[17px] font-semibold">{quote.company_name}</h2>
        <div className="flex shrink-0 items-center gap-1">
          {selected && <span className="badge-status badge-selected">메인에 표시 중</span>}
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="icon"
                  className="-my-1.5 -mr-2"
                  aria-label={`${quote.company_name} 견적 더보기`}
                >
                  <MoreVertical className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onEdit}>수정</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                  삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="mt-1 space-y-1 text-[14px]">
        {(quote.worker_name || quote.phone) && (
          <p className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground">
            {quote.worker_name && <span>{quote.worker_name}</span>}
            {quote.worker_name && quote.phone && <span aria-hidden>·</span>}
            {quote.phone && (
              <a
                href={telHref(quote.phone)}
                className="inline-flex min-h-7 items-center gap-1 text-primary hover:underline"
                aria-label={`${quote.company_name}에 전화 ${quote.phone}`}
              >
                <Phone className="size-3.5" aria-hidden />
                <span className="money">{quote.phone}</span>
              </a>
            )}
          </p>
        )}
        <p className="flex items-center gap-1.5">
          <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="money">{dateText(quote)}</span>
          <span className="text-muted-foreground">
            · 항목 {itemCount}개({a.checkedCount}개 체크)
          </span>
        </p>
        {quote.quote_files.length > 0 && (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <Paperclip className="size-3.5" aria-hidden />
            첨부파일 {quote.quote_files.length}개
          </p>
        )}
      </div>

      <div className="mt-3 border-t pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="money text-[20px] font-bold">{formatMoney(a.total)}</span>
          <VatTag excluded={quote.vat_excluded} />
        </div>
        <p className="money mt-0.5 text-[13px] text-muted-foreground">
          {quote.vat_excluded
            ? `체크 합계(공급가) ${formatNumber(a.checkedSubtotal)} + 부가세 10% ${formatNumber(a.vat)}`
            : `체크 합계 ${formatNumber(a.checkedSubtotal)} · 전체 ${formatNumber(a.allSubtotal)}`}
        </p>
        <div className={cn('mt-3 grid gap-2', canEdit ? 'grid-cols-2' : 'grid-cols-1')}>
          {canEdit &&
            (selected ? (
              <Button variant="outline" onClick={onUnselect}>
                선택 해제
              </Button>
            ) : (
              <Button onClick={onSelect}>이 견적 선택</Button>
            ))}
          {/* 단순 조회. 수정은 더보기 메뉴에서만 */}
          <Button variant="outline" onClick={onView} aria-label={`${quote.company_name} 견적 보기`}>
            보기
          </Button>
        </div>
      </div>
    </Card>
  );
}
