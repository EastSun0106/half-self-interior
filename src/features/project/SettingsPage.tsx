import { useState, type ReactNode } from 'react';
import { ChevronRight, Copy, Share2 } from 'lucide-react';
import { useNavigate } from 'react-router';

import { AppBar } from '@/components/app/AppBar';
import { CardSkeleton } from '@/components/app/CardSkeleton';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/features/access/accessContext';
import { ViewLinkButton } from '@/features/access/ViewLinkButton';
import { weekdaysLabel } from '@/features/project/projectLabels';
import { ProcessEditSheet } from '@/features/project/settings/ProcessEditSheet';
import { ProjectInfoSheet, WorkdaysSheet } from '@/features/project/settings/ProjectInfoSheet';
import { MembersGroup } from '@/features/members/MembersGroup';
import { useProject } from '@/features/project/useProject';
import { copyText, shareOrCopy } from '@/lib/clipboard';
import { parseDate } from '@/lib/dates';
import { formatShortDate } from '@/lib/format';
import { formatCode, shareLinkFor } from '@/lib/shareCode';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';

type Sheet = 'info' | 'processes' | 'workdays' | null;

const ROW = 'flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 px-1 text-[13px] font-semibold text-muted-foreground">{title}</h2>
      <div className="divide-y rounded-xl border bg-card">{children}</div>
    </section>
  );
}

function NavRow({ label, detail, onClick }: { label: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(ROW, 'press-row outline-none hover:bg-accent/40 focus-visible:bg-accent')}
    >
      <span className="min-w-0">
        <span className="block text-[15px] font-medium">{label}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{detail}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}

/** P7 설정 /settings (5.7) */
export function SettingsPage() {
  const navigate = useNavigate();
  const { code, clearCode } = useAccess();
  const { data: project } = useProject();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const close = (open: boolean) => !open && setSheet(null);

  if (!project || !code) {
    return (
      <>
        <AppBar title="설정" />
        <main className="space-y-3 px-4 pt-3">
          <CardSkeleton count={3} />
        </main>
      </>
    );
  }

  const start = parseDate(project.start_date)!;
  const infoDetail = [project.apartment_name, `${project.area_pyeong}평`, `착공 ${formatShortDate(start)}`]
    .filter(Boolean)
    .join(' · ');
  const customCount = project.project_processes.filter((p) => p.is_custom).length;

  return (
    <>
      <AppBar title="설정" />
      <OfflineBanner />
      <main className="space-y-6 px-4 pt-4 pb-10">
        <Group title="견적서">
          <NavRow label="기본 정보" detail={infoDetail} onClick={() => setSheet('info')} />
          <NavRow
            label="공정 편집"
            detail={`${project.project_processes.length}개 공정 · 직접 입력 ${customCount}개`}
            onClick={() => setSheet('processes')}
          />
          <NavRow
            label="작업 불가일"
            detail={`${weekdaysLabel(project.non_working_weekdays)}${project.public_holidays ? ' · 공휴일' : ''} · 지정일 ${project.holidays.length}개`}
            onClick={() => setSheet('workdays')}
          />
        </Group>

        <Group title="공유">
          <div className={ROW}>
            <span className="min-w-0">
              <span className="block text-[13px] text-muted-foreground">공유코드</span>
              <span className="money block text-[18px] font-bold tracking-wider">{formatCode(code)}</span>
            </span>
            <span className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                className="h-9 px-3"
                onClick={async () =>
                  notify((await copyText(formatCode(code))) ? '복사했어요' : '복사하지 못했어요')
                }
              >
                <Copy className="size-4" aria-hidden />
                복사
              </Button>
              <Button
                variant="outline"
                className="h-9 px-3"
                onClick={async () => {
                  const r = await shareOrCopy({
                    title: '우리집 견적서',
                    text: `공유코드 ${formatCode(code)}`,
                    url: shareLinkFor(code),
                  });
                  if (r === 'copied') notify('링크를 복사했어요');
                  else if (r === 'failed') notify('복사하지 못했어요');
                }}
              >
                <Share2 className="size-4" aria-hidden />
                공유
              </Button>
            </span>
          </div>
          <div className={ROW}>
            <span className="min-w-0">
              <span className="block text-[15px] font-medium">보기 전용 링크</span>
              <span className="block text-[13px] text-muted-foreground">제3자는 보기만 할 수 있어요</span>
            </span>
            <ViewLinkButton className="h-9 shrink-0 px-3" />
          </div>
          <div className={cn(ROW, 'opacity-60')} aria-disabled="true">
            <span className="min-w-0">
              <span className="block text-[15px] font-medium">공유코드 변경</span>
              <span className="block text-[13px] text-muted-foreground">
                로그인 기능이 생기면 바꿀 수 있어요
              </span>
            </span>
            <span className="tag bg-neutral text-neutral-foreground shrink-0">준비 중</span>
          </div>
        </Group>

        <MembersGroup />

        <Group title="이 기기">
          <button
            type="button"
            onClick={() => setLeaveOpen(true)}
            className={cn(
              ROW,
              'press-row text-[15px] font-medium text-destructive outline-none hover:bg-accent/40 focus-visible:bg-accent',
            )}
          >
            이 기기에서 나가기
          </button>
        </Group>
        <p className="-mt-4 px-1 text-[13px] text-muted-foreground">
          이 기기에 저장된 코드만 지워져요. 견적서 데이터는 그대로 남아요.
        </p>
      </main>

      <ProjectInfoSheet open={sheet === 'info'} onOpenChange={close} project={project} />
      <ProcessEditSheet open={sheet === 'processes'} onOpenChange={close} project={project} />
      <WorkdaysSheet open={sheet === 'workdays'} onOpenChange={close} project={project} />
      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="이 기기에서 나갈까요?"
        description="이 기기에 저장된 코드만 지워져요. 견적서 데이터는 그대로 남아요."
        confirmLabel="나가기"
        destructive
        onConfirm={() => {
          clearCode();
          navigate('/start', { replace: true });
        }}
      />
    </>
  );
}
