// 표준 일정 계산(명세 9.4): 순수 함수. 같은 입력이면 항상 같은 결과를 낸다.
import {
  areaFactor,
  CATALOG,
  CATALOG_BY_KEY,
  catalogPreds,
  isCatalogKey,
  type CatalogKey,
  type FinishOrder,
} from '@/features/timeline/catalog';
import { addDays, parseDate, toDateString, type DateString } from '@/lib/dates';

export type CustomProcessInput = {
  /** 'custom-' + 소문자·숫자 */
  key: string;
  name: string;
  /** 작업일 */
  days: number;
  /** 선행 공정 key(기본 ['wallpaper']) */
  preds: string[];
};

export type ScheduleInput = {
  startDate: DateString;
  areaPyeong: number;
  bathroomCount: number;
  /** 작업 불가 요일(0=일 … 6=토) */
  nonWorkingWeekdays: readonly number[];
  /** 작업 불가일 */
  holidays: readonly DateString[];
  finishOrder: FinishOrder;
  selectedKeys: readonly CatalogKey[];
  customProcesses: readonly CustomProcessInput[];
};

export type ScheduledProcess = {
  key: string;
  name: string;
  durationDays: number;
  /** 원래 선행 공정(프리셋 반영). 입주청소는 ['*'] */
  predKeys: string[];
  lagDays: number;
  start: DateString;
  end: DateString;
  /** 위상 정렬 순서(0부터) */
  sortOrder: number;
};

/** 선행 공정이 서로를 기다리는 순환 */
export class ScheduleCycleError extends Error {
  readonly keys: string[];

  constructor(keys: string[]) {
    super(`선행 공정이 서로를 기다리게 돼요: ${keys.join(', ')}`);
    this.name = 'ScheduleCycleError';
    this.keys = keys;
  }
}

export const DEFAULT_CUSTOM_PREDS = ['wallpaper'] as const;

/** 평형·욕실 수로 공정의 작업일을 구한다(9.1·9.2) */
export function catalogDuration(key: CatalogKey, areaPyeong: number, bathroomCount: number): number {
  const entry = CATALOG_BY_KEY[key];
  if (key === 'bathroom') return Math.max(1, entry.baseDays + 2 * (bathroomCount - 1));
  if (!entry.scaled) return entry.baseDays;
  return Math.max(1, Math.round(entry.baseDays * areaFactor(areaPyeong)));
}

type Node = {
  key: string;
  name: string;
  durationDays: number;
  preds: readonly string[] | '*';
  lagDays: number;
  /** 동률일 때 처리 순서(카탈로그 순, 직접 입력은 입주청소 바로 앞) */
  rank: number;
};

export function computeSchedule(input: ScheduleInput): ScheduledProcess[] {
  const start = parseDate(input.startDate);
  if (!start) throw new Error(`착공일 형식이 올바르지 않아요: ${input.startDate}`);

  const selected = new Set<CatalogKey>(input.selectedKeys);
  const cleaningRank = CATALOG.findIndex((c) => c.key === 'cleaning');

  // 1) 공정 노드 만들기
  const nodes = new Map<string, Node>();
  CATALOG.forEach((entry, index) => {
    if (!selected.has(entry.key)) return;
    nodes.set(entry.key, {
      key: entry.key,
      name: entry.name,
      durationDays: catalogDuration(entry.key, input.areaPyeong, input.bathroomCount),
      preds: catalogPreds(entry.key, input.finishOrder),
      lagDays: entry.lagDays,
      rank: index === cleaningRank ? cleaningRank + 1 + input.customProcesses.length : index,
    });
  });
  input.customProcesses.forEach((custom, i) => {
    nodes.set(custom.key, {
      key: custom.key,
      name: custom.name,
      durationDays: Math.max(1, custom.days),
      preds: custom.preds,
      lagDays: 0,
      rank: cleaningRank + i, // 카탈로그 뒤·입주청소 바로 앞, 입력 순서대로
    });
  });

  // 2) 유효 선행: 선택되지 않은 선행은 그 공정의 선행으로 거슬러 올라간다
  const effectivePreds = (node: Node): string[] => {
    if (node.preds === '*') return [...nodes.keys()].filter((k) => k !== node.key);
    const result = new Set<string>();
    const visited = new Set<string>();
    const walk = (key: string) => {
      if (visited.has(key)) return;
      visited.add(key);
      if (nodes.has(key)) {
        if (key !== node.key) result.add(key);
        return;
      }
      if (!isCatalogKey(key)) return; // 지워진 직접 입력 공정 등 알 수 없는 key는 무시
      const preds = catalogPreds(key, input.finishOrder);
      if (preds === '*') return;
      preds.forEach(walk);
    };
    node.preds.forEach(walk);
    return [...result];
  };

  const predMap = new Map<string, string[]>();
  nodes.forEach((node) => predMap.set(node.key, effectivePreds(node)));

  // 3) 위상 정렬(Kahn) — 처리 가능한 공정 중 rank가 가장 작은 것부터
  const remaining = new Map<string, number>();
  predMap.forEach((preds, key) => remaining.set(key, preds.length));
  const order: Node[] = [];
  const done = new Set<string>();
  while (order.length < nodes.size) {
    const ready = [...nodes.values()]
      .filter((n) => !done.has(n.key) && remaining.get(n.key) === 0)
      .sort((a, b) => a.rank - b.rank);
    if (ready.length === 0) {
      throw new ScheduleCycleError([...nodes.keys()].filter((k) => !done.has(k)));
    }
    const next = ready[0];
    order.push(next);
    done.add(next.key);
    predMap.forEach((preds, key) => {
      if (preds.includes(next.key)) remaining.set(key, (remaining.get(key) ?? 0) - 1);
    });
  }

  // 4) 날짜 계산
  const offWeekdays = new Set(input.nonWorkingWeekdays);
  const holidays = new Set(input.holidays);
  const isWorkingDay = (d: Date) => !offWeekdays.has(d.getDay()) && !holidays.has(toDateString(d));
  const firstWorkingDayFrom = (d: Date) => {
    let cur = d;
    // 작업 가능한 요일이 최소 하루는 있으므로(검증 규칙) 반드시 끝난다. 안전장치로 3년 제한
    for (let i = 0; i < 366 * 3 && !isWorkingDay(cur); i += 1) cur = addDays(cur, 1);
    return cur;
  };

  const ends = new Map<string, Date>();
  return order.map((node, sortOrder) => {
    let candidate = start;
    for (const predKey of predMap.get(node.key) ?? []) {
      const predEnd = ends.get(predKey)!;
      const lag = nodes.get(predKey)!.lagDays;
      const after = addDays(predEnd, 1 + lag); // 대기일(양생)은 달력일
      if (after > candidate) candidate = after;
    }
    const startDay = firstWorkingDayFrom(candidate);
    let endDay = startDay;
    for (let worked = 1; worked < node.durationDays; worked += 1) {
      endDay = firstWorkingDayFrom(addDays(endDay, 1));
    }
    ends.set(node.key, endDay);

    return {
      key: node.key,
      name: node.name,
      durationDays: node.durationDays,
      predKeys: node.preds === '*' ? ['*'] : [...node.preds],
      lagDays: node.lagDays,
      start: toDateString(startDay),
      end: toDateString(endDay),
      sortOrder,
    };
  });
}

/** 무작위 직접 입력 공정 key: 'custom-' + 소문자·숫자 8자 (DB 제약 ^custom-[a-z0-9]{6,12}$) */
export function newCustomKey(random: () => number = Math.random): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 8; i += 1) suffix += alphabet[Math.floor(random() * alphabet.length)];
  return `custom-${suffix}`;
}
