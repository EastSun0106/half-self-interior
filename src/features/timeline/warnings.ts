// 일정 순서 경고·겹침 알림: 표시 일정(확정·일부 추정·표준)을 공정 순서(선행 공정 + 양생일)와 비교한다.
// - 순서 경고(order): 직접 선행 공정이 끝나기 전(양생 포함)에 시작
// - 겹침 알림(overlap): 직접 선행은 아니지만 앞서 끝나야 하는 공정(선행의 선행…)과 날짜가 겹침
// 표준 일정끼리는 원래 순서대로 계산되므로 검사하지 않는다(둘 중 하나라도 확정·일부 추정일 때만).
import type { ScheduleKind } from '@/components/app/ScheduleTag';
import { catalogPreds, isCatalogKey, type FinishOrder } from '@/features/timeline/catalog';
import { addDays, parseDate, WEEKDAY_LABELS, type DateString } from '@/lib/dates';

export type WarningKind = 'order' | 'overlap';

export type ScheduleWarning = {
  /** 숨기기용 키: 종류·두 공정·두 일정. 일정이 바뀌면 키가 바뀌어 다시 보인다 */
  id: string;
  kind: WarningKind;
  /** 경고가 붙는 공정(뒤 공정) */
  processId: string;
  /** 상대 공정(앞서 끝나야 하는 공정) */
  otherId: string;
  message: string;
};

export type WarningInput = {
  id: string;
  key: string;
  name: string;
  predKeys: readonly string[];
  lagDays: number;
  start: DateString;
  end: DateString;
  kind: ScheduleKind;
};

const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAY_LABELS[d.getDay()]})`;

export function computeWarnings(items: readonly WarningInput[], finishOrder: FinishOrder): ScheduleWarning[] {
  const byKey = new Map(items.map((p) => [p.key, p]));

  // 직접 선행: 없는 공정은 카탈로그 순서를 따라 거슬러 올라가 가장 가까운 있는 공정을 찾는다
  const directPreds = (p: WarningInput): WarningInput[] => {
    if (p.predKeys.includes('*')) return items.filter((o) => o.id !== p.id);
    const found = new Map<string, WarningInput>();
    const seen = new Set<string>();
    const walk = (key: string) => {
      if (seen.has(key)) return;
      seen.add(key);
      const hit = byKey.get(key);
      if (hit) {
        if (hit.id !== p.id) found.set(hit.id, hit);
        return;
      }
      if (!isCatalogKey(key)) return;
      const preds = catalogPreds(key, finishOrder);
      if (preds !== '*') preds.forEach(walk);
    };
    p.predKeys.forEach(walk);
    return [...found.values()];
  };

  const direct = new Map(items.map((p) => [p.id, directPreds(p)]));

  // 모든 앞 공정(선행의 선행…)
  const ancestors = (p: WarningInput): WarningInput[] => {
    const out = new Map<string, WarningInput>();
    const stack = [...(direct.get(p.id) ?? [])];
    while (stack.length) {
      const q = stack.pop()!;
      if (q.id === p.id || out.has(q.id)) continue;
      out.set(q.id, q);
      stack.push(...(direct.get(q.id) ?? []));
    }
    return [...out.values()];
  };

  const warnings: ScheduleWarning[] = [];
  for (const p of items) {
    const ps = parseDate(p.start)!;
    const pe = parseDate(p.end)!;
    const directIds = new Set((direct.get(p.id) ?? []).map((q) => q.id));
    for (const q of ancestors(p)) {
      if (p.kind === 'default' && q.kind === 'default') continue;
      const qs = parseDate(q.start)!;
      const qe = parseDate(q.end)!;
      const id = (kind: WarningKind) => `${kind}:${p.id}:${q.id}:${p.start}~${p.end}:${q.start}~${q.end}`;
      if (directIds.has(q.id)) {
        const earliest = addDays(qe, 1 + q.lagDays);
        if (ps < earliest) {
          const message =
            ps > qe && q.lagDays > 0
              ? `${q.name} 양생(${md(addDays(earliest, -1))}까지) 중에 시작해요`
              : `${q.name}(${md(qe)} 종료)보다 먼저 시작해요`;
          warnings.push({ id: id('order'), kind: 'order', processId: p.id, otherId: q.id, message });
        }
      } else if (ps <= qe && qs <= pe) {
        warnings.push({
          id: id('overlap'),
          kind: 'overlap',
          processId: p.id,
          otherId: q.id,
          message: `${q.name} 일정(${md(qs)}~${md(qe)})과 겹쳐요`,
        });
      }
    }
  }
  return warnings;
}

/** 공정별로 묶기(순서 경고가 먼저) */
export function groupWarnings(warnings: readonly ScheduleWarning[]): Map<string, ScheduleWarning[]> {
  const map = new Map<string, ScheduleWarning[]>();
  for (const w of warnings) {
    const list = map.get(w.processId) ?? [];
    list.push(w);
    map.set(w.processId, list);
  }
  map.forEach((list) => list.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'order' ? -1 : 1)));
  return map;
}
