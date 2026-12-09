import { Info } from 'lucide-react';

/** 일정 영향 값이 바뀌었을 때 안내(5.7) */
export function ScheduleNotice() {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-xl bg-info/40 px-3 py-2.5 text-[13px] text-info-foreground"
    >
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      표준 일정을 다시 계산해요. 업체 견적에 입력한 날짜는 바뀌지 않아요.
    </p>
  );
}
