import { useId, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

export type FieldControlProps = {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  'aria-required'?: true;
};

type FieldProps = {
  label: ReactNode;
  required?: boolean;
  help?: ReactNode;
  error?: string;
  /** 라벨 줄 오른쪽(예: "N개 선택") */
  aside?: ReactNode;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
};

/**
 * 라벨 + 입력 + 도움말/오류 묶음. 입력에 id·aria-describedby·aria-invalid를 넘겨
 * 도움말·오류를 스크린리더와 연결한다(5.0). 오류가 있으면 도움말 자리에 오류를 보여 준다.
 */
export function Field({ label, required, help, error, aside, className, children }: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? help;

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[14px] font-medium">
          {label}
          {required && (
            <span className="text-destructive" aria-hidden>
              {' '}
              *
            </span>
          )}
        </label>
        {aside}
      </div>
      {children({
        id,
        'aria-describedby': message ? messageId : undefined,
        'aria-invalid': error ? true : undefined,
        'aria-required': required ? true : undefined,
      })}
      {message && (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={cn('mt-1 text-[13px]', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {message}
        </p>
      )}
    </div>
  );
}
