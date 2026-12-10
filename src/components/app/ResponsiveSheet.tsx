import type { ReactNode } from 'react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useIsDesktop } from '@/hooks/useMediaQuery';

type ResponsiveSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** 제목 줄 오른쪽 버튼(예: 수정/취소 토글) */
  headerAction?: ReactNode;
};

/** 모바일은 하단 시트(손잡이, 최대 90dvh), 데스크톱(1024px 이상)은 Dialog (5.0) */
export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  headerAction,
}: ResponsiveSheetProps) {
  const isDesktop = useIsDesktop();

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          {/* 오른쪽 위 닫기(X)와 겹치지 않게 pr-8 */}
          <div className="flex min-h-9 items-center justify-between gap-2 pr-8">
            <DialogTitle className="text-[17px] font-semibold">{title}</DialogTitle>
            {headerAction}
          </div>
          {description && <DialogDescription>{description}</DialogDescription>}
          {children}
          {footer}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="gap-0 px-4 pt-2" showCloseButton={false}>
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border" />
        <div className="flex min-h-9 items-center justify-between gap-2">
          <SheetTitle className="text-[17px]">{title}</SheetTitle>
          {headerAction}
        </div>
        {description ? (
          <SheetDescription className="mt-1">{description}</SheetDescription>
        ) : (
          <SheetDescription className="sr-only">{title}</SheetDescription>
        )}
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}
