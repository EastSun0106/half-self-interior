import { describe, expect, it } from 'vitest';

import { formatCode, hasForbiddenChar, isValidCode, normalizeCode } from './shareCode';

describe('shareCode (8.2 테스트 벡터)', () => {
  it("normalizeCode(' np23-uuwz ') → NP23UUWZ", () => {
    expect(normalizeCode(' np23-uuwz ')).toBe('NP23UUWZ');
  });
  it("isValidCode('NP23-UUWZ') → true", () => {
    expect(isValidCode('NP23-UUWZ')).toBe(true);
  });
  it("isValidCode('HOME2027') → false (O, 0 포함)", () => {
    expect(isValidCode('HOME2027')).toBe(false);
  });
  it("formatCode('np23uuwz') → NP23-UUWZ", () => {
    expect(formatCode('np23uuwz')).toBe('NP23-UUWZ');
  });
  it('4자 이하는 하이픈 없이, 8자 넘으면 잘라 표시', () => {
    expect(formatCode('np2')).toBe('NP2');
    expect(formatCode('NP23U')).toBe('NP23-U');
    expect(formatCode('NP23UUWZXX')).toBe('NP23-UUWZ');
  });
  it('금지 문자 감지', () => {
    expect(hasForbiddenChar('HOME')).toBe(true);
    expect(hasForbiddenChar('np23-uuwz')).toBe(false);
  });
});
