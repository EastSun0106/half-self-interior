// 메인 화면 집계(10장 summary): 공정별 표시 모델 + 요약 카드 값
import type { ProcessStatus } from '@/components/app/StatusBadge';
import { displaySchedule, type DisplaySchedule } from '@/features/main/displaySchedule';
import type { ProcessDetail, ProjectDetail, QuoteDetail } from '@/features/project/api';
import { calcQuote, type QuoteAmounts } from '@/features/quotes/calc';
import { effectiveHolidays } from '@/features/timeline/koreanHolidays';
import { createWorkCalendar } from '@/features/timeline/workCalendar';
import { diffDays, parseDate, type DateString } from '@/lib/dates';

export type ProcessView = {
  process: ProcessDetail;
  status: ProcessStatus;
  quoteCount: number;
  selected: QuoteDetail | null;
  /** 선택 견적의 금액(선택 견적이 없으면 null) */
  amounts: QuoteAmounts | null;
  schedule: DisplaySchedule;
};

export type MainSummary = {
  /** Σ 선택 견적 total */
  total: number;
  /** Σ 선택 견적 vat */
  vatAdded: number;
  /** 부가세 별도인 선택 견적 수 */
  vatExcludedCount: number;
  selectedCount: number;
  processCount: number;
  /** 공사 완료·진행 중 공정 수 */
  doneCount: number;
  inProgressCount: number;
  /** 예산 − 총액(예산 미입력이면 null). 음수면 초과 */
  budgetLeft: number | null;
  /** 공사 기간: 표시 일정의 가장 이른 시작 ~ 가장 늦은 종료 */
  period: { start: DateString; end: DateString } | null;
  /** 입주 예정일 − 가장 늦은 종료(달력일, 입주일 미입력이면 null). 음수면 초과 */
  moveInSlack: number | null;
};

export function quoteAmounts(quote: QuoteDetail): QuoteAmounts {
  return calcQuote(
    quote.quote_items.map((i) => ({ amount: i.amount, isChecked: i.is_checked })),
    quote.vat_excluded,
  );
}

/** 공정별 표시 모델. 정렬: 표시 일정 시작일 → sort_order (5.4) */
export function buildProcessViews(project: ProjectDetail): ProcessView[] {
  const calendar = createWorkCalendar(
    project.non_working_weekdays,
    effectiveHolidays(project.holidays, project.public_holidays),
  );
  return project.project_processes
    .map((process) => {
      const selected = process.quotes.find((q) => q.id === process.selected_quote_id) ?? null;
      const quoteCount = process.quotes.length;
      const status: ProcessStatus = selected ? 'selected' : quoteCount > 0 ? 'pending' : 'none';
      return {
        process,
        status,
        quoteCount,
        selected,
        amounts: selected ? quoteAmounts(selected) : null,
        schedule: displaySchedule(process, selected, calendar),
      };
    })
    .sort(
      (a, b) =>
        a.schedule.start.localeCompare(b.schedule.start) || a.process.sort_order - b.process.sort_order,
    );
}

/**
 * 공정 카드 목록 정렬: 선택 견적 최종 금액이 높은 순(desc).
 * 선택 견적이 없는 공정은 맨 뒤, 금액이 같으면 기존 순서(일정순)를 유지한다.
 * 공정표(간트)는 일정순을 그대로 쓴다.
 */
export function sortByAmountDesc(views: ProcessView[]): ProcessView[] {
  return [...views].sort((a, b) => (b.amounts?.total ?? -1) - (a.amounts?.total ?? -1));
}

export function summarize(
  views: ProcessView[],
  project: Pick<ProjectDetail, 'budget' | 'move_in_date'>,
): MainSummary {
  const picked = views.filter((v) => v.amounts !== null);
  const total = picked.reduce((s, v) => s + v.amounts!.total, 0);
  const vatAdded = picked.reduce((s, v) => s + v.amounts!.vat, 0);
  const vatExcludedCount = picked.filter((v) => v.selected!.vat_excluded).length;

  const period =
    views.length === 0
      ? null
      : {
          start: views.reduce(
            (m, v) => (v.schedule.start < m ? v.schedule.start : m),
            views[0].schedule.start,
          ),
          end: views.reduce((m, v) => (v.schedule.end > m ? v.schedule.end : m), views[0].schedule.end),
        };
  const moveIn = project.move_in_date ? parseDate(project.move_in_date) : null;
  const lastEnd = period ? parseDate(period.end) : null;

  return {
    total,
    vatAdded,
    vatExcludedCount,
    selectedCount: picked.length,
    processCount: views.length,
    doneCount: views.filter((v) => v.process.status === 'done').length,
    inProgressCount: views.filter((v) => v.process.status === 'in_progress').length,
    budgetLeft: project.budget === null ? null : project.budget - total,
    period,
    moveInSlack: moveIn && lastEnd ? diffDays(lastEnd, moveIn) : null,
  };
}
