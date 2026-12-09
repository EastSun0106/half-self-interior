import { useFormContext, useWatch } from 'react-hook-form';

import { Field } from '@/components/app/Field';
import { Input } from '@/components/ui/input';
import type { ProjectFormInput } from '@/features/project/schemas';
import { toDateString, today } from '@/lib/dates';

/** 견적서 기본 정보(5.3 1~3): 아파트명 · 평형·타입 · 착공일. P3와 설정의 기본 정보 수정에서 사용 */
export function BasicInfoFields() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ProjectFormInput>();
  const startDate = useWatch({ control, name: 'startDate' });
  const startInPast = startDate !== '' && startDate < toDateString(today());

  return (
    <>
      <Field label="아파트명" error={errors.apartmentName?.message}>
        {(p) => <Input {...p} {...register('apartmentName')} placeholder="예: ○○아파트" />}
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="평형" required error={errors.areaPyeong?.message}>
          {(p) => (
            <div className="relative">
              <Input
                {...p}
                {...register('areaPyeong')}
                inputMode="numeric"
                placeholder="32"
                className="pr-9"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
                평
              </span>
            </div>
          )}
        </Field>
        <Field label="타입" error={errors.unitType?.message}>
          {(p) => <Input {...p} {...register('unitType')} placeholder="예: 84A" />}
        </Field>
      </div>

      <Field
        label="착공일"
        required
        error={errors.startDate?.message}
        help={startInPast ? '이미 지난 날짜예요' : undefined}
      >
        {(p) => <Input {...p} {...register('startDate')} type="date" />}
      </Field>
    </>
  );
}
