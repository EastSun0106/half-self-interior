// 폼 값 → 표준 일정 계산 입력. 필수값(평형·착공일·공정 1개 이상)이 유효하지 않으면 null
import type { ProjectFormInput, ProjectFormOutput } from '@/features/project/schemas';
import type { ScheduleInput } from '@/features/timeline/schedule';
import { effectiveHolidays } from '@/features/timeline/koreanHolidays';
import { isDateString } from '@/lib/dates';

export function scheduleInputFromForm(v: ProjectFormInput | ProjectFormOutput): ScheduleInput | null {
  const area = typeof v.areaPyeong === 'number' ? v.areaPyeong : Number(v.areaPyeong.trim());
  if (!Number.isInteger(area) || area < 5 || area > 150) return null;
  if (typeof v.areaPyeong === 'string' && !/^\d{1,3}$/.test(v.areaPyeong.trim())) return null;
  if (!isDateString(v.startDate)) return null;
  if (v.selectedKeys.length + v.customProcesses.length === 0) return null;
  if (v.nonWorkingWeekdays.length > 6) return null;
  return {
    startDate: v.startDate,
    areaPyeong: area,
    bathroomCount: v.bathroomCount,
    nonWorkingWeekdays: v.nonWorkingWeekdays,
    holidays: effectiveHolidays(v.holidays.filter(isDateString), v.publicHolidays),
    finishOrder: v.finishOrder,
    selectedKeys: v.selectedKeys,
    customProcesses: v.customProcesses,
  };
}
