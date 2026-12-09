import { cn } from '@/lib/utils';

// 부가세 태그: 별도(info) · 포함(neutral) (5.0, 5.8)
export function VatTag({ excluded, className }: { excluded: boolean; className?: string }) {
  return excluded ? (
    <span className={cn('tag tag-vat', className)}>VAT 별도</span>
  ) : (
    <span className={cn('tag bg-neutral text-neutral-foreground', className)}>VAT 포함</span>
  );
}
