import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Eye,
  History,
  Images,
  Info,
  ListChecks,
  LogOut,
  MoreVertical,
  RefreshCw,
  Settings,
  Share2,
} from 'lucide-react';
import { useNavigate } from 'react-router';

import { AppBar } from '@/components/app/AppBar';
import { BottomBar, BottomBarSpacer } from '@/components/app/BottomBar';
import { CardSkeleton } from '@/components/app/CardSkeleton';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { EmptyState } from '@/components/app/EmptyState';
import { Money } from '@/components/app/Money';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAccess } from '@/features/access/accessContext';
import { ShareSheet } from '@/features/access/ShareSheet';
import { HistoryDialog } from '@/features/history/HistoryDialog';
import { ContractorsDialog } from '@/features/main/ContractorsDialog';
import { ProcessCard } from '@/features/main/ProcessCard';
import { buildProcessViews, sortByAmountDesc, summarize } from '@/features/main/summary';
import { SummaryCard } from '@/features/main/SummaryCard';
import { SyncStatus } from '@/features/main/SyncStatus';
import { TimelineCard } from '@/features/main/TimelineCard';
import type { ProjectDetail } from '@/features/project/api';
import { ProcessEditSheet } from '@/features/project/settings/ProcessEditSheet';
import { ProjectInfoSheet } from '@/features/project/settings/ProjectInfoSheet';
import { useProject } from '@/features/project/useProject';
import { effectiveHolidays } from '@/features/timeline/koreanHolidays';

/** AppBar 제목: "아파트명 · 평형(타입)", 아파트명이 없으면 "우리집 견적서" */
function titleOf(p: ProjectDetail) {
  if (!p.apartment_name) return '우리집 견적서';
  return `${p.apartment_name} · ${p.area_pyeong}평${p.unit_type ? `(${p.unit_type})` : ''}`;
}

/** 요약 카드가 화면에 보이는지(보이면 하단 합계 바를 숨긴다) */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: '-56px 0px 0px 0px', // AppBar 높이만큼 제외
    });
    observer.observe(el);
    return () => observer.disconnect();
  });
  return [ref, inView] as const;
}

/** P4 메인 / (5.4): 요약·공정표·공정 카드·하단 합계 */
export function MainPage() {
  const navigate = useNavigate();
  const { code, clearCode, canEdit } = useAccess();
  const query = useProject();
  const [shareOpen, setShareOpen] = useState(false);
  // 메인에서 바로 여는 시트·모달(닫으면 메인에 그대로 남는다)
  const [infoOpen, setInfoOpen] = useState(false);
  const [processesOpen, setProcessesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [contractorsOpen, setContractorsOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [summaryRef, summaryInView] = useInView<HTMLDivElement>();

  const project = query.data;
  const views = useMemo(() => (project ? buildProcessViews(project) : []), [project]);
  const summary = useMemo(() => (project ? summarize(views, project) : null), [views, project]);
  // 공정 카드는 금액 높은 순, 공정표는 일정순
  const cardViews = useMemo(() => sortByAmountDesc(views), [views]);

  // 간트 막대를 누르면 해당 공정 카드로 스크롤하고 1초간 강조
  useEffect(() => {
    if (!highlighted) return;
    const timer = window.setTimeout(() => setHighlighted(null), 1000);
    return () => window.clearTimeout(timer);
  }, [highlighted]);
  const focusProcess = (id: string) => {
    document.getElementById(`process-card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlighted(id);
  };

  const leave = () => {
    clearCode();
    navigate('/start', { replace: true });
  };

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="icon" aria-label="더보기">
          <MoreVertical className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem onSelect={() => setInfoOpen(true)}>
          <Info aria-hidden />
          기본 정보 보기
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setContractorsOpen(true)}>
          <Building2 aria-hidden />
          계약업체 정보 보기
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/album')}>
          <Images aria-hidden />
          현장 앨범
        </DropdownMenuItem>
        {canEdit && (
          <>
            <DropdownMenuItem onSelect={() => setProcessesOpen(true)}>
              <ListChecks aria-hidden />
              공정 편집
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setHistoryOpen(true)}>
              <History aria-hidden />
              수정이력
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setShareOpen(true)}>
              <Share2 aria-hidden />
              공유
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/settings')}>
              <Settings aria-hidden />
              설정
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={() => navigate('/start')}>
          <ArrowLeftRight aria-hidden />
          다른 견적서로 전환
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setLeaveOpen(true)}>
          <LogOut aria-hidden />이 기기에서 나가기
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const unselected = summary ? summary.processCount - summary.selectedCount : 0;

  return (
    <>
      <AppBar title={project ? titleOf(project) : '우리집 견적서'} back={false} actions={menu} />
      <OfflineBanner />
      {!canEdit && (
        <p
          role="status"
          className="flex items-center gap-2 bg-secondary px-4 py-2 text-[13px] text-muted-foreground"
        >
          <Eye className="size-4 shrink-0" aria-hidden />
          보기 전용 링크로 보고 있어요. 내용을 바꿀 수 없어요.
        </p>
      )}

      {!project ? (
        <main className="space-y-3 px-4 pt-3 pb-6">
          {query.isError ? (
            <EmptyState
              icon={RefreshCw}
              message="견적서를 불러오지 못했어요"
              action={
                <Button variant="outline" onClick={() => void query.refetch()}>
                  다시 시도
                </Button>
              }
            />
          ) : (
            <CardSkeleton count={4} />
          )}
        </main>
      ) : (
        <main className="px-4 pt-3 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-6">
          <div className="space-y-3 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:self-start">
            <SyncStatus
              code={code!}
              updatedAt={query.dataUpdatedAt}
              failed={query.isError}
              fetching={query.isFetching}
              onShare={() => setShareOpen(true)}
              onRetry={() => void query.refetch()}
              readOnly={!canEdit}
            />
            <SummaryCard ref={summaryRef} summary={summary!} />
            <TimelineCard
              views={views}
              nonWorkingWeekdays={project.non_working_weekdays}
              holidays={effectiveHolidays(project.holidays, project.public_holidays)}
              onBarClick={focusProcess}
            />
          </div>

          <section aria-label="공정 목록" className="mt-3 space-y-3 lg:col-start-1 lg:row-start-1 lg:mt-0">
            {cardViews.map((view) => (
              <ProcessCard key={view.process.id} view={view} highlighted={highlighted === view.process.id} />
            ))}
          </section>

          <BottomBarSpacer className="h-24" />
        </main>
      )}

      {summary && !summaryInView && (
        <BottomBar>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] text-muted-foreground">선택 공정 합계 · 미선정 {unselected}개</p>
              <Money value={summary.total} className="text-[18px] font-bold" />
            </div>
            <Button variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              요약 보기
            </Button>
          </div>
        </BottomBar>
      )}

      {code && canEdit && <ShareSheet open={shareOpen} onOpenChange={setShareOpen} code={code} />}
      {project && <ProjectInfoSheet open={infoOpen} onOpenChange={setInfoOpen} project={project} />}
      {project && canEdit && (
        <ProcessEditSheet open={processesOpen} onOpenChange={setProcessesOpen} project={project} />
      )}
      {canEdit && <HistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} />}
      <ContractorsDialog open={contractorsOpen} onOpenChange={setContractorsOpen} views={views} />
      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="이 기기에서 나갈까요?"
        description="이 기기에 저장된 코드만 지워져요. 견적서 데이터는 그대로 남아요."
        confirmLabel="나가기"
        destructive
        onConfirm={leave}
      />
    </>
  );
}
