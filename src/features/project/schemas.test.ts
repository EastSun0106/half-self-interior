import { describe, expect, it } from 'vitest';

import { defaultProjectForm, MSG, projectFormSchema, type ProjectFormInput } from './schemas';

const valid: ProjectFormInput = {
  ...defaultProjectForm,
  areaPyeong: '32',
  startDate: '2027-03-08',
  selectedKeys: ['wallpaper'],
};

function messages(input: ProjectFormInput) {
  const r = projectFormSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

describe('견적서 폼 검증 (11장)', () => {
  it('필수값만 있으면 통과하고 평형은 숫자로 바뀐다', () => {
    const r = projectFormSchema.parse(valid);
    expect(r.areaPyeong).toBe(32);
  });

  it.each(['', '4', '151', '3.5', 'abc'])('평형 %j → 오류', (areaPyeong) => {
    expect(messages({ ...valid, areaPyeong })).toContain(MSG.area);
  });

  it('착공일 없음/잘못된 날짜', () => {
    expect(messages({ ...valid, startDate: '' })).toContain(MSG.startDate);
    expect(messages({ ...valid, startDate: '2027-02-30' })).toContain(MSG.startDate);
  });

  it('공정 0개', () => {
    expect(messages({ ...valid, selectedKeys: [] })).toContain(MSG.processes);
  });

  it('입주일은 착공일 이후', () => {
    expect(messages({ ...valid, moveInDate: '2027-03-07' })).toContain(MSG.moveIn);
    expect(messages({ ...valid, moveInDate: '2027-03-08' })).toEqual([]);
  });

  it('예산 0~100억 정수', () => {
    expect(messages({ ...valid, budget: '30,000,000' })).toEqual([]);
    expect(messages({ ...valid, budget: '10,000,000,001' })).toContain(MSG.amount);
  });

  it('작업 불가 요일은 최대 6개', () => {
    expect(messages({ ...valid, nonWorkingWeekdays: [0, 1, 2, 3, 4, 5, 6] })).toContain(MSG.weekdays);
  });

  it('직접 입력 공정 이름 중복', () => {
    const c = (key: string) => ({ key, name: '탄성코트', days: 1, preds: ['wallpaper'] });
    expect(messages({ ...valid, customProcesses: [c('custom-aaaaaa'), c('custom-bbbbbb')] })).toContain(
      MSG.duplicate,
    );
  });
});
