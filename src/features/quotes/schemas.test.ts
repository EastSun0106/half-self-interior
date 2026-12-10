import { describe, expect, it } from 'vitest';

import { makeQuote } from '@/test/fixtures';

import { toSaveQuoteArgs } from './api';
import { CUSTOM_OPTION } from './itemPresets';
import { newQuoteForm, QUOTE_MSG, quoteFormSchema, quoteToForm, type QuoteFormValues } from './schemas';

const valid = (over: Partial<QuoteFormValues> = {}): QuoteFormValues => ({
  ...newQuoteForm(false),
  companyName: '한빛도배',
  items: [{ choice: '실크벽지', customName: '', amount: '2,400,000', isChecked: true, memo: '', group: '' }],
  ...over,
});
const messages = (v: QuoteFormValues) => {
  const r = quoteFormSchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}:${i.message}`);
};

describe('견적 폼 검증 (11장)', () => {
  it('유효한 값', () => expect(messages(valid())).toEqual([]));
  it('업체명·연락처·완공<착공', () => {
    expect(messages(valid({ companyName: '  ' }))).toEqual([`companyName:${QUOTE_MSG.company}`]);
    expect(messages(valid({ phone: '010-12' }))).toEqual([`phone:${QUOTE_MSG.phone}`]);
    for (const ok of ['010-1234-5678', '02-123-4567', '1588-1234', '01012345678'])
      expect(messages(valid({ phone: ok }))).toEqual([]);
    expect(messages(valid({ startDate: '2027-04-09', endDate: '2027-04-08' }))).toEqual([
      `endDate:${QUOTE_MSG.endBeforeStart}`,
    ]);
  });
  it('항목: 0개, 미선택, 직접 입력 빈 이름, 금액 오류', () => {
    expect(messages(valid({ items: [] }))).toEqual([`items:${QUOTE_MSG.noItems}`]);
    expect(
      messages(
        valid({
          items: [
            { choice: '', customName: '', amount: '1', isChecked: true, memo: '', group: '' },
            { choice: CUSTOM_OPTION, customName: ' ', amount: '', isChecked: true, memo: '', group: '' },
          ],
        }),
      ),
    ).toEqual([
      `items.0.choice:${QUOTE_MSG.pickItem}`,
      `items.1.customName:${QUOTE_MSG.itemName}`,
      `items.1.amount:${QUOTE_MSG.amount}`,
    ]);
  });
});

describe('저장 인자·폼 복원', () => {
  it('save_quote 인자: 이름·금액·순서·빈 날짜 null', () => {
    const args = toSaveQuoteArgs(
      valid({
        vatExcluded: true,
        items: [
          { choice: '실크벽지', customName: '', amount: '2,400,000', isChecked: true, memo: '', group: '' },
          {
            choice: CUSTOM_OPTION,
            customName: ' 거실 포인트 ',
            amount: '150,000',
            isChecked: false,
            memo: '안방',
            group: '',
          },
        ],
      }),
      { projectId: 'proj', processId: 'proc' },
    );
    expect(args.p_quote).toMatchObject({
      id: null,
      vat_excluded: true,
      start_date: null,
      select_after_save: true,
    });
    expect(args.p_items).toEqual([
      { name: '실크벽지', amount: 2_400_000, is_checked: true, sort_order: 0, memo: '', group_name: null },
      {
        name: '거실 포인트',
        amount: 150_000,
        is_checked: false,
        sort_order: 1,
        memo: '안방',
        group_name: null,
      },
    ]);
  });
  it('수정 화면: 목록에 없는 항목명은 "직접 입력"으로 복원', () => {
    const q = makeQuote('p', [
      ['실크벽지', 2_400_000],
      ['걸레받이 철거(거실)', 80_000, false],
    ]);
    expect(quoteToForm(q, 'wallpaper', true).items).toEqual([
      { choice: '실크벽지', customName: '', amount: '2,400,000', isChecked: true, memo: '', group: '' },
      {
        choice: CUSTOM_OPTION,
        customName: '걸레받이 철거(거실)',
        amount: '80,000',
        isChecked: false,
        memo: '',
        group: '',
      },
    ]);
  });
});
