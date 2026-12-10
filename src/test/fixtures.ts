// 테스트용 견적서 데이터 생성기
import type { ProcessDetail, ProjectDetail, QuoteDetail } from '@/features/project/api';

let seq = 0;
const id = (prefix: string) => `${prefix}-${(seq += 1)}`;
const NOW = '2026-12-09T00:00:00.000Z';

export function makeQuote(
  processId: string,
  items: [name: string, amount: number, checked?: boolean][],
  over: Partial<QuoteDetail> = {},
): QuoteDetail {
  const quoteId = over.id ?? id('q');
  return {
    id: quoteId,
    project_id: 'proj-1',
    process_id: processId,
    company_name: '업체',
    worker_name: null,
    phone: null,
    start_date: null,
    end_date: null,
    vat_excluded: false,
    quote_date: null,
    memo: null,
    created_at: NOW,
    updated_at: NOW,
    quote_files: [],
    ...over,
    quote_items: items.map(([name, amount, checked = true], i) => ({
      id: id('i'),
      project_id: 'proj-1',
      quote_id: quoteId,
      name,
      amount,
      is_checked: checked,
      group_name: null,
      sort_order: i,
      memo: null,
      created_at: NOW,
    })),
  };
}

export function makeProcess(
  key: string,
  name: string,
  start: string,
  end: string,
  over: Partial<ProcessDetail> = {},
): ProcessDetail {
  return {
    id: over.id ?? `proc-${key}`,
    project_id: 'proj-1',
    key,
    name,
    is_custom: false,
    sort_order: 0,
    duration_days: 2,
    pred_keys: [],
    lag_days: 0,
    default_start: start,
    default_end: end,
    selected_quote_id: null,
    memo: null,
    status: 'planned',
    created_at: NOW,
    updated_at: NOW,
    quotes: [],
    process_photos: [],
    ...over,
  };
}

export function makeProject(processes: ProcessDetail[], over: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: 'proj-1',
    apartment_name: '한빛아파트',
    area_pyeong: 32,
    unit_type: '84A',
    start_date: '2027-03-08',
    move_in_date: null,
    budget: null,
    bathroom_count: 2,
    non_working_weekdays: [0, 6],
    holidays: [],
    public_holidays: false,
    finish_order: 'A',
    memo: null,
    owner_id: null,
    created_at: NOW,
    updated_at: NOW,
    project_processes: processes,
    ...over,
  };
}

/** 10장 메인 테스트 벡터: 철거 1,800,000 + 도배 3,300,000(VAT 별도) + 설비 미선정 */
export function vectorProject(over: Partial<ProjectDetail> = {}): ProjectDetail {
  const demolition = makeProcess('demolition', '철거', '2027-03-08', '2027-03-09', { sort_order: 0 });
  const demoQuote = makeQuote(demolition.id, [['전체 철거', 1_800_000]], {
    company_name: '튼튼철거',
    worker_name: '김철수',
    phone: '010-1234-5678',
    start_date: '2027-03-08',
    end_date: '2027-03-10',
  });
  demolition.quotes = [demoQuote];
  demolition.selected_quote_id = demoQuote.id;

  const plumbing = makeProcess('plumbing', '설비', '2027-03-10', '2027-03-12', {
    sort_order: 1,
    duration_days: 3,
  });
  plumbing.quotes = [
    makeQuote(plumbing.id, [['배관', 2_000_000]]),
    makeQuote(plumbing.id, [['배관', 2_200_000]]),
  ];

  const wallpaper = makeProcess('wallpaper', '도배', '2027-04-08', '2027-04-09', { sort_order: 2 });
  const wallQuote = makeQuote(
    wallpaper.id,
    [
      ['실크벽지', 2_400_000],
      ['인건비', 600_000],
      ['천장 도배', 150_000, false],
    ],
    { company_name: '한빛도배', vat_excluded: true, start_date: '2027-04-09' },
  );
  wallpaper.quotes = [wallQuote];
  wallpaper.selected_quote_id = wallQuote.id;

  const cleaning = makeProcess('cleaning', '입주청소', '2027-04-15', '2027-04-15', {
    sort_order: 3,
    duration_days: 1,
  });

  return makeProject([demolition, plumbing, wallpaper, cleaning], over);
}
