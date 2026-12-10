// 견적서 정보 검증(명세 11장): Zod 스키마 = DB 제약과 동일하게
import { z } from 'zod';

import { CATALOG, CATALOG_KEYS } from '@/features/timeline/catalog';
import { isDateString } from '@/lib/dates';
import { parseAmount } from '@/lib/format';

export const MSG = {
  area: '평형을 5~150 사이 숫자로 입력해 주세요',
  startDate: '착공일을 선택해 주세요',
  processes: '공정을 하나 이상 골라 주세요',
  duplicate: '이미 있는 공정이에요',
  customName: '공정 이름을 1~20자로 입력해 주세요',
  moveIn: '입주일은 착공일 이후여야 해요',
  amount: '금액을 확인해 주세요',
  weekdays: '작업할 수 있는 요일이 하루는 있어야 해요',
} as const;

export const MAX_AMOUNT = 10_000_000_000;

export const customProcessSchema = z.object({
  key: z.string().regex(/^custom-[a-z0-9]{6,12}$/),
  name: z.string().trim().min(1, MSG.customName).max(20, MSG.customName),
  days: z.number().int().min(1).max(60),
  preds: z.array(z.string()),
});

/** 폼 입력값(문자열 그대로) → 검증 후 숫자·null로 바꾼 값 */
export const projectFormSchema = z
  .object({
    apartmentName: z.string().trim().max(50, '아파트명은 50자까지 쓸 수 있어요'),
    areaPyeong: z
      .string()
      .trim()
      .regex(/^\d{1,3}$/, MSG.area)
      .transform(Number)
      .pipe(z.number().int().min(5, MSG.area).max(150, MSG.area)),
    unitType: z.string().trim().max(20, '타입은 20자까지 쓸 수 있어요'),
    startDate: z.string().refine(isDateString, MSG.startDate),
    selectedKeys: z.array(z.enum(CATALOG_KEYS)),
    customProcesses: z.array(customProcessSchema),
    moveInDate: z.string().refine((v) => v === '' || isDateString(v), '날짜를 확인해 주세요'),
    budget: z.string(),
    bathroomCount: z.number().int().min(0).max(5),
    nonWorkingWeekdays: z.array(z.number().int().min(0).max(6)).max(6, MSG.weekdays),
    holidays: z.array(z.string().refine(isDateString)),
    publicHolidays: z.boolean(),
    finishOrder: z.enum(['A', 'B']),
    memo: z.string().trim().max(1000, '메모는 1,000자까지 쓸 수 있어요'),
  })
  .superRefine((v, ctx) => {
    if (v.selectedKeys.length + v.customProcesses.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['selectedKeys'], message: MSG.processes });
    }
    const names = v.customProcesses.map((c) => c.name.trim());
    if (new Set(names).size !== names.length) {
      ctx.addIssue({ code: 'custom', path: ['customProcesses'], message: MSG.duplicate });
    }
    if (v.moveInDate && v.startDate && v.moveInDate < v.startDate) {
      ctx.addIssue({ code: 'custom', path: ['moveInDate'], message: MSG.moveIn });
    }
    if (v.budget.trim() !== '') {
      const amount = parseAmount(v.budget);
      if (amount === null || amount > MAX_AMOUNT) {
        ctx.addIssue({ code: 'custom', path: ['budget'], message: MSG.amount });
      }
    }
  });

export type ProjectFormInput = z.input<typeof projectFormSchema>;
export type ProjectFormOutput = z.output<typeof projectFormSchema>;

export const defaultProjectForm: ProjectFormInput = {
  apartmentName: '',
  areaPyeong: '',
  unitType: '',
  startDate: '',
  selectedKeys: [],
  customProcesses: [],
  moveInDate: '',
  budget: '',
  bathroomCount: 2,
  nonWorkingWeekdays: [0, 6],
  holidays: [],
  publicHolidays: true,
  finishOrder: 'A',
  memo: '',
};

/** 직접 입력 공정 이름 검사: 1~20자, 카탈로그·다른 직접 입력 공정과 중복 불가 */
export function validateCustomName(name: string, customs: readonly { name: string }[]): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 20) return MSG.customName;
  const taken = [...CATALOG.map((c) => c.name), ...customs.map((c) => c.name)];
  return taken.includes(trimmed) ? MSG.duplicate : null;
}
