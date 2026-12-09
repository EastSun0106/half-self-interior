// 공유코드 유틸(8.2): 31종 문자(0·1·I·L·O 제외) 8자리, 표시는 XXXX-XXXX
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 8;

/** 대문자로 바꾸고 영숫자 외 문자(공백·하이픈 등)를 지운다 */
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, '');

/** 정규화 후 허용 문자 8자리인지 */
export const isValidCode = (s: string) => /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/.test(normalizeCode(s));

/** 표시용: 4자 뒤에 하이픈 */
export const formatCode = (s: string) => {
  const c = normalizeCode(s);
  return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4, 8)}` : c;
};

/** 코드에 쓰이지 않는 문자(0, 1, I, L, O)가 들어 있는지 */
export const hasForbiddenChar = (s: string) => /[01ILO]/.test(normalizeCode(s));

/** 공유 링크: /join/:code (8.3: 진입 즉시 주소에서 코드를 지운다) */
export const shareLinkFor = (code: string, origin: string = window.location.origin) =>
  `${origin}/join/${normalizeCode(code)}`;
