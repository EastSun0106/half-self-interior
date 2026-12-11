import { CalendarClock } from 'lucide-react';
import { Link } from 'react-router';

import { CallButton } from '@/components/app/CallButton';
import { Card } from '@/components/app/Card';
import { ScheduleTag } from '@/components/app/ScheduleTag';
import type { ProcessView } from '@/features/main/summary';
import type { TodayModel } from '@/features/main/today';
import { parseDate } from '@/lib/dates';
import { formatShortDate } from '@/lib/format';

/** 공정 한 줄: 이름(공정 화면 링크) + 업체 · 시공자 + 전화 버튼 */
function ProcessLine({ view, meta }: { view: ProcessView; meta: React.ReactNode }) {
  const q = view.selected;
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 text-[15px]">
          <Link to={`/process/${view.process.id}`} className="font-semibold hover:underline">
            {view.process.name}
          </Link>
          <span className="text-[13px] text-muted-foreground">{meta}</span>
          <ScheduleTag kind={view.schedule.kind} />
        </p>
        <p className="truncate text-[13px] text-muted-foreground">
          {q ? [q.company_name, q.worker_name].filter(Boolean).join(' · ') : '업체 미선정'}
        </p>
      </div>
      {q?.phone && <CallButton phone={q.phone} name={q.company_name} />}
    </li>
  );
}

/** 오늘 할 일(메인 맨 위): 오늘 작업 공정 · 이번 주 시작 공정 · 착공 D-day. 공사가 끝나면 숨긴다 */
export function TodayCard({ model, now }: { model: TodayModel | null; now: Date }) {
  if (!model || model.mode === 'after') return null;

  if (model.mode === 'before') {
    const start = parseDate(model.first.schedule.start)!;
    return (
      <Card aria-labelledby="today-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="today-title" className="text-[17px] font-semibold">
            착공까지
          </h2>
          <span className="badge-status bg-accent text-accent-foreground">D-{model.dDay}</span>
        </div>
        <p className="mt-1 text-[14px]">
          {formatShortDate(start)} <b>{model.first.process.name}</b>부터 시작해요
        </p>
        {model.unselected > 0 && (
          <p className="text-[13px] text-muted-foreground">
            업체 미선정 공정 {model.unselected}개 · 견적을 골라 주세요
          </p>
        )}
      </Card>
    );
  }

  return (
    <Card aria-labelledby="today-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="today-title" className="text-[17px] font-semibold">
          오늘 {formatShortDate(now)}
        </h2>
        {model.working ? (
          <span className="badge-status bg-accent text-accent-foreground">공사 {model.dayOfWork}일째</span>
        ) : (
          <span className="badge-status badge-pending">쉬는 날</span>
        )}
      </div>

      {model.active.length > 0 ? (
        <ul className="mt-1 divide-y" aria-label="오늘 작업">
          {model.active.map(({ view, dayNo }) => (
            <ProcessLine key={view.process.id} view={view} meta={`${dayNo}/${view.schedule.workDays}일째`} />
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[14px] text-muted-foreground">
          {model.working ? '오늘은 작업이 없어요' : '오늘은 작업하지 않는 날이에요'}
        </p>
      )}

      {model.upcoming.length > 0 && (
        <div className="mt-2 border-t pt-2">
          <p className="flex items-center gap-1 text-[12px] font-semibold text-muted-foreground">
            <CalendarClock className="size-3.5" aria-hidden />
            {model.upcomingThisWeek ? '이번 주 시작' : '다음 작업'}
          </p>
          <ul aria-label={model.upcomingThisWeek ? '이번 주 시작' : '다음 작업'}>
            {model.upcoming.map((u) => (
              <ProcessLine key={u.view.process.id} view={u.view} meta={`${formatShortDate(u.start)} · D-${u.dDay}`} />
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
