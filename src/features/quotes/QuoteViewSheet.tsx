import { useState } from 'react';
import { Check } from 'lucide-react';

import { CallButton } from '@/components/app/CallButton';
import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { VatTag } from '@/components/app/VatTag';
import { FileViewer } from '@/features/files/FileViewer';
import { ThumbGrid, useSavedThumbs } from '@/features/files/FileThumbs';
import { quoteAmounts } from '@/features/main/summary';
import type { QuoteDetail } from '@/features/project/api';
import { parseDate } from '@/lib/dates';
import { formatDateRange, formatMoney, formatNumber, formatShortDate } from '@/lib/format';
import { cn } from '@/lib/utils';

type QuoteViewSheetProps = {
  quote: QuoteDetail | null;
  processName: string;
  onOpenChange: (open: boolean) => void;
};

const date = (v: string | null) => (v ? formatShortDate(parseDate(v)!) : null);

function scheduleText(q: QuoteDetail) {
  const s = q.start_date ? parseDate(q.start_date) : null;
  const e = q.end_date ? parseDate(q.end_date) : null;
  if (s && e) return formatDateRange(s, e);
  if (s) return `${formatShortDate(s)} 착공`;
  if (e) return `${formatShortDate(e)} 완공`;
  return '미정(표준 일정)';
}

/** 항목을 묶음(욕실1·욕실2…) 순서대로 나눈다. 묶음 없는 항목은 이름 없는 묶음 하나 */
function groupItems(items: QuoteDetail['quote_items']) {
  const groups: { name: string | null; items: QuoteDetail['quote_items'] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.name === item.group_name) last.items.push(item);
    else groups.push({ name: item.group_name, items: [item] });
  }
  return groups;
}

/** 업체 견적 보기(읽기 전용): 기본 정보 · 항목 · 합계 */
export function QuoteViewSheet({ quote, processName, onOpenChange }: QuoteViewSheetProps) {
  return (
    <ResponsiveSheet
      open={quote !== null}
      onOpenChange={onOpenChange}
      title={quote ? `${quote.company_name} 견적` : '견적 보기'}
      description={`${processName} 공정`}
    >
      {quote && <QuoteView quote={quote} />}
    </ResponsiveSheet>
  );
}

function QuoteView({ quote }: { quote: QuoteDetail }) {
  const a = quoteAmounts(quote);
  const info: [string, React.ReactNode][] = [
    ['시공자명', quote.worker_name ?? '미입력'],
    [
      '연락처',
      quote.phone ? (
        <span className="inline-flex items-center gap-2">
          {quote.phone}
          <CallButton phone={quote.phone} name={quote.company_name} className="-my-1.5" />
        </span>
      ) : (
        '미입력'
      ),
    ],
    ['일정', scheduleText(quote)],
    ['견적일', date(quote.quote_date) ?? '미입력'],
    ['부가세', <VatTag key="vat" excluded={quote.vat_excluded} />],
  ];

  return (
    <div className="space-y-4 pb-2">
      <dl className="divide-y rounded-xl border bg-card">
        {info.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="money min-w-0 text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="quote-view-items">
        <h3 id="quote-view-items" className="mb-2 text-[15px] font-semibold">
          견적 항목 {quote.quote_items.length}개
        </h3>
        <div className="space-y-3">
          {groupItems(quote.quote_items).map((g, gi) => (
            <div key={gi} className="overflow-hidden rounded-xl border bg-card">
              {g.name && (
                <p className="border-b bg-secondary px-4 py-2 text-[14px] font-semibold">
                  {g.name}
                  <span className="money ml-2 font-normal text-muted-foreground">
                    {formatMoney(g.items.filter((i) => i.is_checked).reduce((s, i) => s + i.amount, 0))}
                  </span>
                </p>
              )}
              <ul className="divide-y">
                {g.items.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 px-4 py-2.5 text-[15px]">
                    <span
                      className={cn(
                        'mt-0.5 grid size-5 shrink-0 place-items-center rounded border',
                        item.is_checked
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input',
                      )}
                      aria-label={item.is_checked ? '포함' : '미포함'}
                      role="img"
                    >
                      {item.is_checked && <Check className="size-3.5" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn(!item.is_checked && 'text-muted-foreground line-through')}>
                        {item.name}
                      </span>
                      {item.memo && (
                        <span className="block text-[13px] text-muted-foreground">{item.memo}</span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'money shrink-0 font-medium',
                        !item.is_checked && 'text-muted-foreground line-through',
                      )}
                    >
                      {formatNumber(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="rounded-xl bg-secondary px-4 py-3">
        <p className="money text-[13px] text-muted-foreground">
          {quote.vat_excluded
            ? `체크 합계(공급가) ${formatNumber(a.checkedSubtotal)} + 부가세 10% ${formatNumber(a.vat)}`
            : `체크 합계 ${formatNumber(a.checkedSubtotal)} · 전체 ${formatNumber(a.allSubtotal)}`}
        </p>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-[14px] font-medium">최종 금액</span>
          <span className="money text-[20px] font-bold">{formatMoney(a.total)}</span>
        </div>
      </div>

      {quote.quote_files.length > 0 && <QuoteFiles quote={quote} />}

      {quote.memo && (
        <div className="rounded-xl border bg-card px-4 py-3">
          <p className="text-[13px] text-muted-foreground">메모</p>
          <p className="mt-1 text-[15px] whitespace-pre-wrap">{quote.memo}</p>
        </div>
      )}
    </div>
  );
}

/** 첨부파일 썸네일 → 누르면 화면 안 뷰어 */
function QuoteFiles({ quote }: { quote: QuoteDetail }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const thumbs = useSavedThumbs(quote.id, quote.quote_files);
  return (
    <section aria-labelledby="quote-view-files">
      <h3 id="quote-view-files" className="mb-2 text-[15px] font-semibold">
        첨부파일 {quote.quote_files.length}개
      </h3>
      <ThumbGrid items={thumbs} onOpen={setViewing} />
      <FileViewer files={quote.quote_files} index={viewing} onIndexChange={setViewing} />
    </section>
  );
}
