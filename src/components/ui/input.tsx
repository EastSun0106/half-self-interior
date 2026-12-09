import * as React from 'react';

import { cn } from '@/lib/utils';

// 입력창: h-12, 16px(iOS 확대 방지), 포커스 ring-2, 오류 시 aria-invalid로 빨간 테두리 (5.0)
export const inputClass =
  'h-12 w-full min-w-0 rounded-md border border-input bg-card px-3 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return <input type={type} data-slot="input" className={cn(inputClass, className)} {...props} />;
}

export { Input };
