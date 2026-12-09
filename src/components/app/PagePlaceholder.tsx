import { Construction } from 'lucide-react';

import { AppBar } from '@/components/app/AppBar';
import { EmptyState } from '@/components/app/EmptyState';

/** 마일스톤 진행 중 아직 구현하지 않은 화면의 자리표시 */
export function PagePlaceholder({ title, back = true }: { title: string; back?: boolean }) {
  return (
    <>
      <AppBar title={title} back={back} />
      <main className="space-y-3 px-4 pt-3 pb-6">
        <EmptyState icon={Construction} message="준비 중인 화면이에요" />
      </main>
    </>
  );
}
