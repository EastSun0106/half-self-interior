import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind 클래스 병합 헬퍼(shadcn 규칙) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
