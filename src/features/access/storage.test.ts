import { afterEach, describe, expect, it } from 'vitest';

import {
  ACTIVE_CODE_KEY,
  clearActiveCode,
  getActiveCode,
  getRecent,
  RECENT_KEY,
  removeRecent,
  setActiveCode,
  touchRecent,
} from './storage';

const CODES = ['AAAA2222', 'BBBB3333', 'CCCC4444', 'DDDD5555', 'EEEE6666', 'FFFF7777'];

describe('공유코드 저장소', () => {
  afterEach(() => window.localStorage.clear());

  it('현재 코드는 정규화해 저장하고, 무효 값은 무시한다', () => {
    setActiveCode('np23-uuwz');
    expect(window.localStorage.getItem(ACTIVE_CODE_KEY)).toBe('NP23UUWZ');
    expect(getActiveCode()).toBe('NP23UUWZ');
    window.localStorage.setItem(ACTIVE_CODE_KEY, 'HOME2027');
    expect(getActiveCode()).toBeNull();
    clearActiveCode();
    expect(getActiveCode()).toBeNull();
  });

  it('최근 견적서는 최신순 최대 5개', () => {
    CODES.forEach((code, i) => touchRecent(code, {}, new Date(2027, 0, 1, 0, i)));
    const recent = getRecent();
    expect(recent).toHaveLength(5);
    expect(recent[0].code).toBe('FFFF7777');
    expect(recent.map((r) => r.code)).not.toContain('AAAA2222');
  });

  it('다시 접속하면 맨 앞으로 올리고 기존 정보는 유지', () => {
    touchRecent('AAAA2222', { apartmentName: '한빛아파트', areaPyeong: 32 }, new Date(2027, 0, 1));
    touchRecent('BBBB3333', {}, new Date(2027, 0, 2));
    touchRecent('aaaa-2222', {}, new Date(2027, 0, 3));
    const [first, second] = getRecent();
    expect(first).toMatchObject({ code: 'AAAA2222', apartmentName: '한빛아파트', areaPyeong: 32 });
    expect(second.code).toBe('BBBB3333');
  });

  it('삭제와 깨진 데이터 처리', () => {
    touchRecent('AAAA2222');
    touchRecent('BBBB3333');
    expect(removeRecent('AAAA2222').map((r) => r.code)).toEqual(['BBBB3333']);
    window.localStorage.setItem(RECENT_KEY, '{깨짐');
    expect(getRecent()).toEqual([]);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([{ code: 'HOME2027', lastOpenedAt: 'x' }, 3]));
    expect(getRecent()).toEqual([]);
  });
});
