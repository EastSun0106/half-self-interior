import { useEffect, useState } from 'react';
import { Copy, Share2, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { formatCode, shareLinkFor } from '@/lib/shareCode';
import { notify } from '@/lib/toast';

type ShareCodeModalProps = {
  open: boolean;
  code: string;
  onStart: () => void;
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** P3-M 공유코드 발급 모달(5.3.3): 바깥 탭·ESC로 닫히지 않고 [시작하기]로만 닫는다 */
export function ShareCodeModal({ open, code, onStart }: ShareCodeModalProps) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const onCopy = async () => {
    if (await copyText(formatCode(code))) setCopied('code');
    else notify('복사하지 못했어요. 코드를 직접 적어 주세요');
  };

  const onShareLink = async () => {
    const url = shareLinkFor(code);
    if (navigator.share) {
      try {
        await navigator.share({ title: '우리집 견적서', text: `공유코드 ${formatCode(code)}`, url });
        return;
      } catch {
        // 사용자가 공유 창을 닫은 경우 등: 복사로 대신한다
      }
    }
    if (await copyText(url)) setCopied('link');
    else notify('복사하지 못했어요');
  };

  return (
    <Dialog open={open}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="max-w-[min(24rem,calc(100%-2rem))] gap-0 sm:max-w-[24rem]"
      >
        <p className="text-[13px] font-semibold text-primary">견적서를 만들었어요</p>
        <DialogTitle className="mt-1 text-[20px] font-bold">공유코드</DialogTitle>
        <DialogDescription className="sr-only">
          가족과 함께 보려면 이 코드나 링크를 보내 주세요.
        </DialogDescription>
        <div
          className="money mt-4 rounded-md bg-secondary py-4 text-center text-[32px] font-bold tracking-[0.15em]"
          aria-label={`공유코드 ${formatCode(code).split('').join(' ')}`}
        >
          {formatCode(code)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={onCopy} aria-live="polite">
            <Copy className="size-4" aria-hidden />
            {copied === 'code' ? '복사했어요' : '코드 복사'}
          </Button>
          <Button type="button" variant="outline" onClick={onShareLink} aria-live="polite">
            <Share2 className="size-4" aria-hidden />
            {copied === 'link' ? '복사했어요' : '링크 공유'}
          </Button>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-warning px-3 py-3 text-[13px] text-warning-foreground">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            이 코드를 아는 사람은 누구나 견적서를 보고 고칠 수 있어요. 믿을 수 있는 사람에게만 알려 주세요.
          </span>
        </div>
        <Button type="button" className="mt-5" onClick={onStart}>
          시작하기
        </Button>
      </DialogContent>
    </Dialog>
  );
}
