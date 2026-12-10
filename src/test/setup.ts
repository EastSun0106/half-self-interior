// Vitest 공통 설정: jest-dom 매처 등록, 테스트마다 렌더 결과 정리
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

// jsdom에는 matchMedia가 없다: 기본은 모바일(일치 없음)로 흉내 낸다
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// jsdom에는 scrollIntoView가 없다
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// jsdom에 없는 ResizeObserver(Radix 체크박스가 사용)
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

// jsdom에는 window.scrollTo가 없다(ScrollRestoration이 호출)
window.scrollTo = (() => {}) as typeof window.scrollTo;
