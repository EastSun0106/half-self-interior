import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2Icon } from 'lucide-react';
import { Slot } from 'radix-ui';

import { cn } from '@/lib/utils';

// 버튼 변형: 명세 5.0 컴포넌트 레시피(primary·outline·destructive·icon·FAB)
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap press outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'h-12 w-full gap-2 rounded-md bg-primary px-4 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90',
        outline:
          'h-11 gap-1.5 rounded-md border border-input bg-card px-4 text-[15px] font-medium hover:bg-accent',
        destructive:
          'h-11 gap-1.5 rounded-md bg-destructive px-4 text-[15px] font-semibold text-destructive-foreground hover:bg-destructive/90',
        icon: 'size-11 rounded-md hover:bg-accent',
        fab: 'h-14 gap-1.5 rounded-full bg-primary px-5 text-[16px] font-semibold text-primary-foreground shadow-lg hover:bg-primary/90 hover:shadow-xl',
        text: 'h-9 rounded-md px-2 text-[14px] font-medium text-primary hover:bg-accent',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** 처리 중: 스피너 + 문구 유지, 클릭 차단 */
    loading?: boolean;
  };

function Button({ className, variant, asChild = false, loading = false, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? 'primary'}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant }), loading && 'pointer-events-none', className)}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2Icon className="size-4 animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
