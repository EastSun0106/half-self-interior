// 공정별 견적 항목 추천 목록. 견적 항목 행의 셀렉트박스에 쓰인다.
// 금액은 넣지 않는다(업체·자재마다 달라 기본값이 오해를 부른다).
import type { CatalogKey } from '@/features/timeline/catalog';

export const CUSTOM_OPTION = '__custom__'; // "직접 입력" 옵션 값

export const COMMON_ITEMS = [
  '자재비',
  '인건비',
  '부자재',
  '운반·양중비',
  '폐기물 처리',
  '보양 작업',
  '출장·기타 비용',
] as const;

export const ITEM_PRESETS: Record<CatalogKey, readonly string[]> = {
  demolition: [
    '전체 철거',
    '바닥재 철거',
    '벽지·몰딩 철거',
    '천장 철거',
    '문·문틀 철거',
    '주방가구 철거',
    '붙박이장 철거',
    '욕실 철거',
    '샷시 철거',
    '현관·발코니 타일 철거',
  ],
  plumbing: [
    '급수·급탕 배관 교체',
    '배수 배관 교체',
    '난방 배관 교체',
    '난방 분배기 교체',
    '주방 배관 이동',
    '욕실 배관 이동',
    '발코니·다용도실 방수',
    '수전 위치 변경',
    '누수 점검',
  ],
  screed: ['바닥 미장(방통)', '난방 배관 시공', '단열재·와이어메시', '바닥 레벨링'],
  window: [
    '거실 샷시',
    '방 샷시',
    '발코니 샷시',
    '주방 창',
    '욕실 창',
    '폴딩도어',
    '방충망',
    '창호 철거·폐기',
    '단열·실리콘 마감',
  ],
  electrical: [
    '전기 배선 교체',
    '분전반(차단기) 교체',
    '에어컨 전용 회로',
    '인덕션 전용 회로',
    '콘센트·스위치 증설',
    '매입등 타공·배선',
    '통신·TV 배선',
    '인터폰·도어락 배선',
  ],
  carpentry: [
    '천장 평탄화',
    '우물천장 철거·평천장',
    '몰딩(천장)',
    '걸레받이',
    '문틀 교체',
    '방문 교체',
    '가벽 설치',
    '아트월',
    '커튼박스',
    '간접조명 박스',
    '벽체 보강(석고·합판)',
  ],
  film: [
    '방문·문틀 필름',
    '현관문 필름',
    '몰딩 필름',
    '샷시 필름',
    '붙박이장 필름',
    '주방가구 필름',
    '신발장 필름',
  ],
  bathroom: [
    '욕실 철거',
    '방수',
    '벽 타일',
    '바닥 타일',
    '양변기',
    '세면대',
    '수전·샤워기',
    '욕실장',
    '천장재',
    '환풍기',
    '샤워부스·파티션',
    '욕조',
    '욕실 액세서리',
    '줄눈',
  ],
  tile: ['주방 벽 타일', '현관 바닥 타일', '발코니 바닥 타일', '다용도실 타일', '타일 줄눈', '타일 자재'],
  paint: ['벽 페인트', '천장 페인트', '발코니 탄성코트', '결로 방지 도장', '퍼티·샌딩'],
  floor_wood: ['강마루', '강화마루', '원목마루', '마루 걸레받이', '기존 바닥 철거', '바닥 레벨링'],
  wallpaper: ['실크벽지', '합지벽지', '천장 도배', '포인트 벽지', '초배(부직포) 작업', '기존 벽지 제거'],
  floor_vinyl: ['장판(모노륨)', '장판 걸레받이', '기존 장판 철거'],
  furniture: [
    '주방 상부장',
    '주방 하부장',
    '주방 상판',
    '싱크볼·수전',
    '후드',
    '키큰장·냉장고장',
    '붙박이장',
    '신발장',
    '아일랜드 식탁',
  ],
  lighting: [
    '거실등',
    '방등',
    '주방등',
    '매입등(다운라이트)',
    '간접조명(LED바)',
    '현관 센서등',
    '스위치·콘센트 교체',
  ],
  middle_door: ['3연동 중문', '원슬라이딩 중문', '여닫이 중문', '중문 철거'],
  cleaning: ['입주청소', '새집증후군 시공', '줄눈 시공', '탄성코트'],
};

/** 공정 key로 셀렉트 옵션 그룹을 만든다. 직접 입력 공정(custom-*)은 공통 항목만 준다. */
export function itemOptionGroups(processKey: string, processName: string) {
  const presets = (ITEM_PRESETS as Record<string, readonly string[]>)[processKey] ?? [];
  return [
    ...(presets.length ? [{ label: `${processName} 추천 항목`, options: presets }] : []),
    { label: '공통', options: COMMON_ITEMS },
  ];
}

/** 저장된 항목명이 추천 목록에 있으면 그 값을, 없으면 "직접 입력"을 선택 상태로 쓴다. */
export function selectValueFor(name: string, processKey: string) {
  const all = itemOptionGroups(processKey, '').flatMap((g) => g.options);
  return all.includes(name) ? name : CUSTOM_OPTION;
}
