// 숨긴 일정 경고(이 기기에만 저장): localStorage 'iq.hiddenWarnings' = { [공유코드]: 경고 id[] }
// 경고 id에는 두 공정의 일정이 들어 있어, 일정이 바뀌면 다시 보인다.
import { useCallback, useState } from 'react';

const KEY = 'iq.hiddenWarnings';

function readAll(): Record<string, string[]> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string[]>)
      : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, string[]>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // 저장소를 쓸 수 없으면 이번 화면에서만 숨긴다
  }
}

export function useHiddenWarnings(code: string | null) {
  const [hidden, setHidden] = useState<string[]>(() => (code ? (readAll()[code] ?? []) : []));

  const save = useCallback(
    (next: string[]) => {
      setHidden(next);
      if (!code) return;
      const all = readAll();
      if (next.length) all[code] = next;
      else delete all[code];
      writeAll(all);
    },
    [code],
  );

  const hide = useCallback((id: string) => save([...new Set([...hidden, id])]), [hidden, save]);
  const showAll = useCallback(() => save([]), [save]);

  return { hidden: new Set(hidden), hide, showAll };
}
