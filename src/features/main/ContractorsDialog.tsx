import { ChevronRight, Phone, Users } from 'lucide-react';
import { useNavigate } from 'react-router';

import { EmptyState } from '@/components/app/EmptyState';
import { ProgressTag } from '@/components/app/ProgressTag';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { ProcessView } from '@/features/main/summary';
import { formatMoney, telHref } from '@/lib/format';

type ContractorsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 공정 표시 모델(일정 순) */
  views: ProcessView[];
};

/** 공정 상세로 이동하면서 이 견적의 보기 시트를 바로 연다 */
export type ProcessDetailLocationState = { viewQuoteId?: string };

/**
 * 계약업체 정보 보기: 공정별 선택(계약) 업체의 업체명·시공자·연락처·견적 총금액.
 * 줄을 누르면 그 공정 상세로 이동해 견적 보기를 연다. 전화번호는 따로 눌려 바로 전화한다.
 */
export function ContractorsDialog({ open, onOpenChange, views }: ContractorsDialogProps) {
  const navigate = useNavigate();
  const contracted = views.filter((v) => v.selected && v.amounts);
  const missing = views.length - contracted.length;
  const total = contracted.reduce((s, v) => s + v.amounts!.total, 0);

  const go = (v: ProcessView) => {
    onOpenChange(false);
    navigate(`/process/${v.process.id}`, {
      state: { viewQuoteId: v.selected!.id } satisfies ProcessDetailLocationState,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[85dvh] flex-col gap-0 sm:max-w-lg"
        // 열 때 첫 줄에 포커스 테두리가 생겨 '선택됨'처럼 보이지 않도록 창 자체에 포커스
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle className="text-[17px] font-semibold">계약업체 정보</DialogTitle>
        <DialogDescription className="mt-1">
          공정마다 메인에 표시 중인(선택한) 업체예요. 누르면 견적 상세로 가요.
        </DialogDescription>
        <div className="-mx-6 mt-3 min-h-0 flex-1 overflow-y-auto border-t px-6">
          {contracted.length === 0 ? (
            <EmptyState icon={Users} message="아직 선택한 업체가 없어요" />
          ) : (
            <ul aria-label="계약업체 목록" className="divide-y">
              {contracted.map((v) => {
                const q = v.selected!;
                return (
                  <li key={v.process.id} className="press-row relative py-3 hover:bg-accent/30">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
                        <span className="truncate font-medium">{v.process.name}</span>
                        <ProgressTag status={v.process.status} />
                      </p>
                      <span className="money shrink-0 text-[15px] font-bold whitespace-nowrap">
                        {formatMoney(v.amounts!.total)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => go(v)}
                          className="block max-w-full truncate text-left text-[16px] font-semibold outline-none after:absolute after:inset-0 focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                          aria-label={`${v.process.name} ${q.company_name} 견적 상세`}
                        >
                          {q.company_name}
                        </button>
                        <p className="flex flex-wrap items-center gap-x-1.5 text-[14px]">
                          <span className="text-muted-foreground">{q.worker_name ?? '시공자 미입력'}</span>
                          {q.phone ? (
                            <a
                              href={telHref(q.phone)}
                              className="relative z-10 inline-flex min-h-9 items-center gap-1 text-primary hover:underline"
                              aria-label={`${q.company_name}에 전화 ${q.phone}`}
                            >
                              <Phone className="size-3.5" aria-hidden />
                              <span className="money">{q.phone}</span>
                            </a>
                          ) : (
                            <span className="text-muted-foreground">· 연락처 미입력</span>
                          )}
                        </p>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {contracted.length > 0 && (
          <div className="-mx-6 border-t px-6 pt-3">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-medium">계약 {contracted.length}곳 합계</span>
              <span className="money text-[17px] font-bold">{formatMoney(total)}</span>
            </div>
            {missing > 0 && (
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                업체를 고르지 않은 공정 {missing}개는 빠져 있어요
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
