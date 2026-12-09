import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';

type AppBarProps = {
  title: ReactNode;
  /** 뒤로가기 표시(메인은 false). 함수를 주면 기본 동작(history back) 대신 실행 */
  back?: boolean | (() => void);
  /** 오른쪽 영역(더보기 메뉴 등, 44px 아이콘 버튼) */
  actions?: ReactNode;
};

// 상단 바: 높이 56px, 가운데 제목 17px/600, 좌우 44px 버튼 자리 (5.0)
export function AppBar({ title, back = true, actions }: AppBarProps) {
  const navigate = useNavigate();
  // 앱 안에서 이동해 왔으면 뒤로, 주소로 바로 들어왔으면 진입 화면으로
  const onBack =
    typeof back === 'function'
      ? back
      : () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/start'));

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b bg-background/95 px-2 backdrop-blur">
      <div className="flex w-11 shrink-0 justify-start">
        {back && (
          <Button variant="icon" aria-label="뒤로가기" onClick={onBack}>
            <ChevronLeft className="size-6" />
          </Button>
        )}
      </div>
      <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold">{title}</h1>
      <div className="flex min-w-11 shrink-0 justify-end">{actions}</div>
    </header>
  );
}
