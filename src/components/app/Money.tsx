import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

type MoneyProps = { value: number; size?: 'base' | 'xl'; className?: string };

// 금액: 항상 "1,234,000원", 숫자 폭 고정(tabular-nums). 총액은 money-xl (5.0)
export function Money({ value, size = 'base', className }: MoneyProps) {
  return <span className={cn(size === 'xl' ? 'money-xl' : 'money', className)}>{formatMoney(value)}</span>;
}
