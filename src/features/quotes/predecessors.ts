// P5 표준 일정 박스의 "선행 공정" 표시
import type { ProcessDetail, ProjectDetail } from '@/features/project/api';
import { catalogPreds, isCatalogKey, type FinishOrder } from '@/features/timeline/catalog';

/** 선행 공정 이름: 견적서에 없는 카탈로그 공정은 그 선행으로 거슬러 올라간다(9장 일정 계산과 같은 규칙) */
export function predecessorNames(process: ProcessDetail, project: ProjectDetail): string {
  if (process.pred_keys.includes('*')) return '모든 공정';
  const byKey = new Map(project.project_processes.map((p) => [p.key, p.name]));
  const names = new Set<string>();
  const visited = new Set<string>();
  const walk = (key: string) => {
    if (visited.has(key)) return;
    visited.add(key);
    const name = byKey.get(key);
    if (name) return void names.add(name);
    if (!isCatalogKey(key)) return;
    const preds = catalogPreds(key, project.finish_order as FinishOrder);
    if (preds !== '*') preds.forEach(walk);
  };
  process.pred_keys.forEach(walk);
  names.delete(process.name);
  return [...names].join(', ');
}
