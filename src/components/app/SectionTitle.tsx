import type { ReactNode } from 'react';

// 섹션 제목: 설정·목록 그룹 위 13px/600 muted (5.0)
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mt-6 mb-2 text-[13px] font-semibold text-muted-foreground">{children}</h2>;
}
