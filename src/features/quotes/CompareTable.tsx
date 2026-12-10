import { useState } from 'react';

import { Card } from '@/components/app/Card';
import { Button } from '@/components/ui/button';
import type { CompareRow } from '@/features/quotes/compare';
import { formatMoney, formatNumber } from '@/lib/format';

const COLLAPSED = 3;

/** 견적 비교 표(5.5 3번): 최종 금액 오름차순, 1위 "최저" */
export function CompareTable({ rows, hints }: { rows: CompareRow[]; hints: string[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, COLLAPSED);

  return (
    <Card className="p-0">
      <div className="px-4 pt-4 pb-2">
        <h2 className="text-[17px] font-semibold">견적 비교</h2>
        <p className="text-[12px] text-muted-foreground">부가세 포함 금액 기준</p>
      </div>
      <table className="compare-table text-[14px]">
        <colgroup>
          <col style={{ width: '40%' }} />
          <col style={{ width: '36%' }} />
          <col style={{ width: '24%' }} />
        </colgroup>
        <thead>
          <tr className="text-[12px] text-muted-foreground">
            <th scope="col">업체</th>
            <th scope="col" className="!text-right">
              최종 금액
            </th>
            <th scope="col">부가세</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r, i) => (
            <tr key={r.quote.id}>
              <th scope="row" className="font-medium">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{r.quote.company_name}</span>
                  {i === 0 && <span className="badge-status badge-selected shrink-0">최저</span>}
                </span>
              </th>
              <td className="money !text-right font-semibold whitespace-nowrap">
                {formatMoney(r.amounts.total)}
              </td>
              <td className="text-[13px]">
                {r.quote.vat_excluded ? (
                  <>
                    별도
                    <span className="money block text-[12px] text-muted-foreground">
                      +{formatNumber(r.amounts.vat)}
                    </span>
                  </>
                ) : (
                  '포함'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > COLLAPSED && (
        <div className="px-4 pb-3">
          <Button variant="text" className="w-full" onClick={() => setShowAll(!showAll)}>
            {showAll ? '접기' : `모두 보기 (${rows.length}건)`}
          </Button>
        </div>
      )}
      {hints.length > 0 && (
        <div className="space-y-0.5 border-t px-4 py-3">
          {hints.map((h) => (
            <p key={h} className="text-[12px] text-muted-foreground">
              {h}
            </p>
          ))}
        </div>
      )}
    </Card>
  );
}
