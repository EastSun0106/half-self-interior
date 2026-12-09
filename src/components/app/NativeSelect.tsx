import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export type SelectGroup = { label: string; options: readonly string[] };

type NativeSelectProps = Omit<ComponentProps<'select'>, 'children'> & {
  placeholder?: string;
  groups?: readonly SelectGroup[];
  options?: readonly { value: string; label: string }[];
  /** 맨 아래 추가 옵션(예: "직접 입력") */
  trailing?: { value: string; label: string };
};

// 네이티브 셀렉트(.select): 모바일에서 OS 기본 선택 화면이 떠 조작이 쉽다. <optgroup> 지원 (5.0)
export function NativeSelect({
  placeholder,
  groups,
  options,
  trailing,
  className,
  ...props
}: NativeSelectProps) {
  return (
    <select
      className={cn(
        'select outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive',
        className,
      )}
      {...props}
    >
      {placeholder !== undefined && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options?.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
      {groups?.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </optgroup>
      ))}
      {trailing && <option value={trailing.value}>{trailing.label}</option>}
    </select>
  );
}
