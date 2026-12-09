// P5 → P6 이동 표시: P6에서 저장·삭제 후 P5로 돌아갈 때 히스토리에 P5가 두 번 쌓이지 않게 한다
export type QuoteFormLocationState = { fromDetail?: boolean };
export const FROM_DETAIL: QuoteFormLocationState = { fromDetail: true };
