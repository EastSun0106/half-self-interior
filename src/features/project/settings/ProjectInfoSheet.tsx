import { useState, type ReactNode } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, X } from 'lucide-react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';

import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/features/access/accessContext';
import { diffProject } from '@/features/history/diff';
import {
  affectsSchedule,
  projectToForm,
  saveProjectInfo,
  toProjectUpdate,
  type ProjectDetail,
} from '@/features/project/api';
import { BasicInfoFields } from '@/features/project/BasicInfoFields';
import { ExtraInfoFields, WorkdayFields } from '@/features/project/ExtraInfoFields';
import { FINISH_ORDER_OPTIONS, weekdaysLabel } from '@/features/project/projectLabels';
import { projectFormSchema, type ProjectFormInput, type ProjectFormOutput } from '@/features/project/schemas';
import { ScheduleNotice } from '@/features/project/settings/ScheduleNotice';
import { useProjectWrite } from '@/features/project/settings/useProjectWrite';
import { parseDate } from '@/lib/dates';
import { formatMoney, formatShortDate } from '@/lib/format';

type Kind = 'info' | 'workdays';
type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void; project: ProjectDetail };
type Mode = 'view' | 'edit';

const MENU: Record<Kind, string> = { info: '기본 정보', workdays: '작업 불가일' };

/**
 * 기본 정보 시트: 처음엔 보기(읽기 전용), 제목 오른쪽 [수정]을 누르면 같은 자리에서 수정 폼으로 바뀐다.
 * 수정 중에는 같은 버튼이 [취소]가 되어 입력을 버리고 보기로 돌아간다. 저장하면 보기로 돌아간다.
 */
export function ProjectInfoSheet({ initialMode = 'view', ...props }: SheetProps & { initialMode?: Mode }) {
  const { canEdit } = useAccess();
  const [mode, setMode] = useState<Mode>(initialMode);
  const editing = canEdit && mode === 'edit';
  // 닫았다 다시 열면 처음 모드로
  const onOpenChange = (open: boolean) => {
    if (!open) setMode(initialMode);
    props.onOpenChange(open);
  };

  return (
    <ProjectFormSheet
      kind="info"
      {...props}
      onOpenChange={onOpenChange}
      editing={editing}
      title={editing ? '기본 정보 수정' : '기본 정보 보기'}
      onSaved={() => (initialMode === 'edit' ? onOpenChange(false) : setMode('view'))}
      headerAction={
        canEdit &&
        (editing ? (
          <Button variant="text" className="text-muted-foreground" onClick={() => setMode('view')}>
            <X className="size-4" aria-hidden />
            취소
          </Button>
        ) : (
          <Button variant="outline" className="h-9 px-3 text-[14px]" onClick={() => setMode('edit')}>
            <Pencil className="size-3.5" aria-hidden />
            수정
          </Button>
        ))
      }
    />
  );
}

/** 작업 불가일 시트: 요일 칩 7개 + 날짜 칩 목록 + 날짜 추가 */
export function WorkdaysSheet(props: SheetProps) {
  return (
    <ProjectFormSheet
      kind="workdays"
      {...props}
      editing
      title="작업 불가일"
      onSaved={() => props.onOpenChange(false)}
    />
  );
}

function ProjectFormSheet({
  kind,
  open,
  onOpenChange,
  project,
  editing,
  title,
  onSaved,
  headerAction,
}: SheetProps & {
  kind: Kind;
  editing: boolean;
  title: string;
  onSaved: () => void;
  headerAction?: ReactNode;
}) {
  const formId = `project-${kind}-form`;
  const save = useProjectWrite((client, patch: Patch) => saveProjectInfo(client, patch), {
    success: '저장했어요',
    onDone: onSaved,
    history: { projectId: project.id, entries: (patch) => diffProject(MENU[kind], project, patch) },
  });
  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      headerAction={headerAction}
      footer={
        editing && (
          <Button type="submit" form={formId} loading={save.isPending}>
            저장하기
          </Button>
        )
      }
    >
      {/* 열 때마다(수정으로 바꿀 때마다) 저장된 값으로 새로 시작 */}
      {open &&
        (editing ? (
          <ProjectFormBody
            kind={kind}
            formId={formId}
            project={project}
            onSave={(patch) => save.mutate(patch)}
          />
        ) : (
          <ProjectInfoView project={project} />
        ))}
    </ResponsiveSheet>
  );
}

type Patch = Parameters<typeof saveProjectInfo>[1];

/** 폼 값 → 저장할 값(작업 불가일 시트는 두 칸만) */
function toPatch(kind: Kind, v: ProjectFormOutput): Patch {
  const all = toProjectUpdate(v);
  return kind === 'info'
    ? all
    : {
        non_working_weekdays: all.non_working_weekdays,
        holidays: all.holidays,
        public_holidays: all.public_holidays,
      };
}

function ProjectFormBody({
  kind,
  formId,
  project,
  onSave,
}: {
  kind: Kind;
  formId: string;
  project: ProjectDetail;
  onSave: (patch: Patch) => void;
}) {
  const methods = useForm<ProjectFormInput, unknown, ProjectFormOutput>({
    resolver: zodResolver(projectFormSchema),
    mode: 'onTouched',
    defaultValues: projectToForm(project),
  });
  const values = useWatch({ control: methods.control }) as ProjectFormInput;
  const parsed = projectFormSchema.safeParse(values);
  const changesSchedule = parsed.success && affectsSchedule(project, toPatch(kind, parsed.data));

  return (
    <FormProvider {...methods}>
      <form
        id={formId}
        noValidate
        className="space-y-4 pb-2"
        onSubmit={methods.handleSubmit((v) => onSave(toPatch(kind, v)))}
      >
        {kind === 'info' ? (
          <>
            <BasicInfoFields />
            <ExtraInfoFields />
          </>
        ) : (
          <WorkdayFields />
        )}
        {changesSchedule && <ScheduleNotice />}
      </form>
    </FormProvider>
  );
}

/** 기본 정보 보기(읽기 전용): 라벨 · 값 목록 */
export function ProjectInfoView({ project }: { project: ProjectDetail }) {
  const date = (v: string | null) => (v ? formatShortDate(parseDate(v)!) : '미입력');
  const rows: [string, string][] = [
    ['아파트명', project.apartment_name ?? '미입력'],
    ['평형', `${project.area_pyeong}평${project.unit_type ? ` (${project.unit_type})` : ''}`],
    ['착공일', date(project.start_date)],
    ['입주 예정일', date(project.move_in_date)],
    ['총 예산', project.budget === null ? '미입력' : formatMoney(project.budget)],
    ['욕실 개수', `${project.bathroom_count}개`],
    ['공정', `${project.project_processes.length}개`],
    ['쉬는 요일', weekdaysLabel(project.non_working_weekdays)],
    ['작업 불가일', project.holidays.length > 0 ? [...project.holidays].sort().map(date).join(', ') : '없음'],
    ['공휴일', project.public_holidays ? '자동으로 쉬어요' : '반영 안 함'],
    [
      '마감 순서',
      FINISH_ORDER_OPTIONS.find((o) => o.value === project.finish_order)?.label ?? project.finish_order,
    ],
  ];
  return (
    <div className="pb-2">
      <dl className="divide-y rounded-xl border bg-card">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4 px-4 py-3 text-[15px]">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="money min-w-0 text-right font-medium break-keep">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 rounded-xl border bg-card px-4 py-3">
        <p className="text-[13px] text-muted-foreground">메모</p>
        <p className="mt-1 text-[15px] whitespace-pre-wrap">{project.memo || '없음'}</p>
      </div>
    </div>
  );
}
