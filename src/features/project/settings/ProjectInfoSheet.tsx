import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm, useWatch } from 'react-hook-form';

import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import {
  affectsSchedule,
  projectToForm,
  saveProjectInfo,
  toProjectUpdate,
  type ProjectDetail,
} from '@/features/project/api';
import { BasicInfoFields } from '@/features/project/BasicInfoFields';
import { ExtraInfoFields, WorkdayFields } from '@/features/project/ExtraInfoFields';
import { projectFormSchema, type ProjectFormInput, type ProjectFormOutput } from '@/features/project/schemas';
import { ScheduleNotice } from '@/features/project/settings/ScheduleNotice';
import { useProjectWrite } from '@/features/project/settings/useProjectWrite';

type Kind = 'info' | 'workdays';
type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void; project: ProjectDetail };

const TITLE: Record<Kind, string> = { info: '기본 정보 수정', workdays: '작업 불가일' };

/** 기본 정보 수정 시트: P3의 1~3 + 5.3.1 필드 */
export function ProjectInfoSheet(props: SheetProps) {
  return <ProjectFormSheet kind="info" {...props} />;
}

/** 작업 불가일 시트: 요일 칩 7개 + 날짜 칩 목록 + 날짜 추가 */
export function WorkdaysSheet(props: SheetProps) {
  return <ProjectFormSheet kind="workdays" {...props} />;
}

function ProjectFormSheet({ kind, open, onOpenChange, project }: SheetProps & { kind: Kind }) {
  const formId = `project-${kind}-form`;
  const save = useProjectWrite((client, patch: Patch) => saveProjectInfo(client, patch), {
    success: '저장했어요',
    onDone: () => onOpenChange(false),
  });
  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={TITLE[kind]}
      footer={
        <Button type="submit" form={formId} loading={save.isPending}>
          저장하기
        </Button>
      }
    >
      {/* 열 때마다 저장된 값으로 새로 시작 */}
      {open && (
        <ProjectFormBody
          kind={kind}
          formId={formId}
          project={project}
          onSave={(patch) => save.mutate(patch)}
        />
      )}
    </ResponsiveSheet>
  );
}

type Patch = Parameters<typeof saveProjectInfo>[1];

/** 폼 값 → 저장할 값(작업 불가일 시트는 두 칸만) */
function toPatch(kind: Kind, v: ProjectFormOutput): Patch {
  const all = toProjectUpdate(v);
  return kind === 'info' ? all : { non_working_weekdays: all.non_working_weekdays, holidays: all.holidays };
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
