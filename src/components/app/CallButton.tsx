import { Phone } from 'lucide-react';

import { telHref } from '@/lib/format';
import { cn } from '@/lib/utils';

/** 동그란 전화 버튼: 누르면 바로 전화. 카드 전체 링크 위에서도 눌리도록 z-10 */
export function CallButton({ phone, name, className }: { phone: string; name: string; className?: string }) {
  return (
    <a
      href={telHref(phone)}
      aria-label={`${name}에 전화 ${phone}`}
      className={cn(
        'press relative z-10 inline-grid size-9 shrink-0 place-items-center rounded-full bg-accent text-primary hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        className,
      )}
    >
      <Phone className="size-4" aria-hidden />
    </a>
  );
}
