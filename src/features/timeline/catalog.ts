// 표준 공정 카탈로그(명세 9.1, 30평대 기준 작업일). 숫자는 이 파일에서만 고친다.
// 근거 열의 [S*]는 명세 16장 출처, "가정값"은 출처 없는 앱 기본값이다.

export const CATALOG_KEYS = [
  'demolition',
  'plumbing',
  'screed',
  'window',
  'electrical',
  'carpentry',
  'film',
  'bathroom',
  'tile',
  'paint',
  'floor_wood',
  'wallpaper',
  'floor_vinyl',
  'furniture',
  'lighting',
  'middle_door',
  'cleaning',
] as const;

export type CatalogKey = (typeof CATALOG_KEYS)[number];

export type CatalogEntry = {
  key: CatalogKey;
  /** 표시명 */
  name: string;
  /** 선행 공정(프리셋 A 기준). '*' = 선택된 모든 공정(입주청소) */
  preds: readonly CatalogKey[] | '*';
  /** 기본 작업일(30평대) */
  baseDays: number;
  /** 평형 보정 적용 여부 */
  scaled: boolean;
  /** 완료 후 대기(양생) — 달력일 */
  lagDays: number;
};

export const CATALOG: readonly CatalogEntry[] = [
  // 근거: [S3] 2~3일, [S4] 1~2일
  { key: 'demolition', name: '철거', preds: [], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: [S3] 3~5일
  { key: 'plumbing', name: '설비', preds: ['demolition'], baseDays: 3, scaled: true, lagDays: 0 },
  // 근거: 양생 [S3] 최소 3~5일 · 작업 1일은 가정값
  { key: 'screed', name: '방통(바닥 미장)', preds: ['plumbing'], baseDays: 1, scaled: false, lagDays: 4 },
  // 근거: [S4] 1~2일 · 목공 전 시공 [S1]
  { key: 'window', name: '샷시(창호)', preds: ['demolition'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: [S4] 1~2일 · 목공 전 [S1][S2]
  { key: 'electrical', name: '전기', preds: ['plumbing'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: [S3] 5~7일, [S4] 2~4일
  {
    key: 'carpentry',
    name: '목공',
    preds: ['window', 'electrical', 'screed'],
    baseDays: 5,
    scaled: true,
    lagDays: 0,
  },
  // 근거: 가정값(32평 부분 필름 사례 [S7]은 1일·2일 표기가 섞여 있음) · 필름→타일 [S1][S2][S8]
  { key: 'film', name: '필름', preds: ['carpentry'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: 전체 리모델링 4~7일 [S5] · 욕실 추가분 +2일은 가정값. 작업일 = 5 + 2×(욕실 수−1)
  { key: 'bathroom', name: '욕실', preds: ['film'], baseDays: 5, scaled: false, lagDays: 0 },
  // 근거: 가정값([S3]의 "타일 4~6일"은 욕실 포함 여부 불명 → 욕실 별도라 2일로 가정)
  { key: 'tile', name: '타일(주방·현관·발코니)', preds: ['film'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: [S4] 1~3일 · 타일 뒤 [S2]
  { key: 'paint', name: '도장', preds: ['tile', 'bathroom'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: [S3] 2~3일 · 마루→도배 [S6]
  { key: 'floor_wood', name: '마루', preds: ['paint'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: [S3] 2~3일
  { key: 'wallpaper', name: '도배', preds: ['floor_wood'], baseDays: 2, scaled: true, lagDays: 0 },
  // 근거: 30평대 4~5시간 [S10] · 도배→장판 [S6]
  { key: 'floor_vinyl', name: '장판', preds: ['wallpaper'], baseDays: 1, scaled: true, lagDays: 0 },
  // 근거: [S3] 2~4일 · 도배→가구 [S1]
  {
    key: 'furniture',
    name: '가구(주방·붙박이)',
    preds: ['wallpaper', 'floor_vinyl'],
    baseDays: 3,
    scaled: true,
    lagDays: 0,
  },
  // 근거: 도배 뒤 [S2] · 1일은 가정값
  { key: 'lighting', name: '조명', preds: ['wallpaper'], baseDays: 1, scaled: false, lagDays: 0 },
  // 근거: 가정값(자료 없음)
  { key: 'middle_door', name: '중문', preds: ['wallpaper'], baseDays: 1, scaled: false, lagDays: 0 },
  // 근거: [S3] 1일. 선택된 모든 공정 뒤
  { key: 'cleaning', name: '입주청소', preds: '*', baseDays: 1, scaled: false, lagDays: 0 },
];

export const CATALOG_BY_KEY: Record<CatalogKey, CatalogEntry> = Object.fromEntries(
  CATALOG.map((c) => [c.key, c]),
) as Record<CatalogKey, CatalogEntry>;

export function isCatalogKey(key: string): key is CatalogKey {
  return (CATALOG_KEYS as readonly string[]).includes(key);
}

/** 평형 보정 계수(9.2, 가정값) */
export function areaFactor(areaPyeong: number): number {
  if (areaPyeong < 20) return 0.7;
  if (areaPyeong < 30) return 0.85;
  if (areaPyeong < 40) return 1.0;
  if (areaPyeong < 50) return 1.2;
  return 1.4;
}

export type FinishOrder = 'A' | 'B';

/** 마감 순서 프리셋(9.3): B는 가구 → 마루 → 도배 */
export const FINISH_ORDER_OVERRIDES: Record<
  FinishOrder,
  Partial<Record<CatalogKey, readonly CatalogKey[]>>
> = {
  A: {},
  B: { furniture: ['paint'], floor_wood: ['furniture'] },
};

/** 프리셋을 반영한 선행 공정 */
export function catalogPreds(key: CatalogKey, finishOrder: FinishOrder): readonly CatalogKey[] | '*' {
  return FINISH_ORDER_OVERRIDES[finishOrder][key] ?? CATALOG_BY_KEY[key].preds;
}

/** 공정 선택 프리셋(5.3): 누르면 현재 선택을 대체 */
export const PROCESS_PRESETS: readonly { label: string; keys: readonly CatalogKey[] }[] = [
  {
    label: '올수리',
    keys: [
      'demolition',
      'plumbing',
      'window',
      'electrical',
      'carpentry',
      'film',
      'bathroom',
      'tile',
      'floor_wood',
      'wallpaper',
      'furniture',
      'lighting',
      'cleaning',
    ],
  },
  { label: '도배·장판', keys: ['wallpaper', 'floor_vinyl', 'cleaning'] },
  {
    label: '주방·욕실',
    keys: ['demolition', 'plumbing', 'electrical', 'bathroom', 'tile', 'furniture', 'cleaning'],
  },
];
