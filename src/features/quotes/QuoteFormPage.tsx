import { PagePlaceholder } from '@/components/app/PagePlaceholder';

// P6 업체 견적 등록·수정 — M5에서 구현
export function QuoteFormPage({ mode }: { mode: 'new' | 'edit' }) {
  return <PagePlaceholder title={mode === 'new' ? '견적 등록' : '견적 수정'} />;
}
