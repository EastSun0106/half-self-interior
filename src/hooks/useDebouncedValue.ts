import { useEffect, useState } from 'react';

/** 값이 delayMs 동안 바뀌지 않으면 반영한다(미리보기 재계산 300ms 디바운스, 5.3) */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
