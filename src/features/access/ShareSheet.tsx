import { useEffect, useState } from 'react';
import { Copy, Share2 } from 'lucide-react';

import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import { ViewLinkButton } from '@/features/access/ViewLinkButton';
import { copyText, shareOrCopy } from '@/lib/clipboard';
import { formatCode, shareLinkFor } from '@/lib/shareCode';
import { notify } from '@/lib/toast';

type ShareSheetProps = { open: boolean; onOpenChange: (open: boolean) => void; code: string };

/** 공유 시트: 공유코드 복사 · 링크 공유 */
export function ShareSheet({ open, onOpenChange, code }: ShareSheetProps) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="견적서 공유"
      description="이 코드를 아는 사람은 누구나 견적서를 보고 고칠 수 있어요."
    >
      <div className="money rounded-md bg-secondary py-4 text-center text-[28px] font-bold tracking-[0.15em]">
        {formatCode(code)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          onClick={async () => {
            if (await copyText(formatCode(code))) setCopied('code');
            else notify('복사하지 못했어요');
          }}
        >
          <Copy className="size-4" aria-hidden />
          {copied === 'code' ? '복사했어요' : '코드 복사'}
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            const r = await shareOrCopy({
              title: '우리집 견적서',
              text: `공유코드 ${formatCode(code)}`,
              url: shareLinkFor(code),
            });
            if (r === 'copied') setCopied('link');
            else if (r === 'failed') notify('복사하지 못했어요');
          }}
        >
          <Share2 className="size-4" aria-hidden />
          {copied === 'link' ? '복사했어요' : '링크 공유'}
        </Button>
      </div>
      <div className="mt-3 border-t pt-4 pb-2">
        <p className="text-[15px] font-semibold">보기 전용 링크</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          업체·지인 등 제3자에게 보내요. 받는 사람은 견적을 볼 수만 있고 바꿀 수 없어요.
        </p>
        <ViewLinkButton className="mt-3 w-full" />
      </div>
    </ResponsiveSheet>
  );
}
