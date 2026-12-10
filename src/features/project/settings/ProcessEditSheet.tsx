import { useState } from 'react';
import { Minus, MoreVertical, Plus, Search } from 'lucide-react';

import { CheckboxField } from '@/components/app/CheckboxField';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { Field } from '@/components/app/Field';
import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  addProcesses,
  deleteProcess,
  updateCustomProcess,
  type ProcessDetail,
  type ProjectDetail,
} from '@/features/project/api';
import { validateCustomName } from '@/features/project/schemas';
import { CYCLE_MESSAGE, useProjectWrite } from '@/features/project/settings/useProjectWrite';
import { customProcessEdited, processDeleted, processesAdded } from '@/features/history/diff';
import { predecessorNames } from '@/features/quotes/predecessors';
import { CATALOG, type CatalogKey } from '@/features/timeline/catalog';
import {
  DEFAULT_CUSTOM_PREDS,
  newCustomKey,
  ScheduleCycleError,
  type CustomProcessInput,
} from '@/features/timeline/schedule';

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void; project: ProjectDetail };

/** 공정 편집 시트(5.7): 행마다 공정명 · "작업일 N일 · 선행: 도배" · 더보기, 하단 [+ 공정 추가] */
export function ProcessEditSheet({ open, onOpenChange, project }: SheetProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessDetail | null>(null);
  const [deleting, setDeleting] = useState<ProcessDetail | null>(null);
  const processes = [...project.project_processes].sort((a, b) => a.sort_order - b.sort_order);

  const remove = useProjectWrite((client, id: string) => deleteProcess(client, id), {
    success: '공정을 삭제했어요',
    onDone: () => setDeleting(null),
    history: {
      projectId: project.id,
      entries: (id) => {
        const target = project.project_processes.find((p) => p.id === id);
        return target ? processDeleted(target) : [];
      },
    },
  });

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={onOpenChange}
        title="공정 편집"
        footer={
          <Button variant="outline" onClick={() => setAddOpen(true)}>
            <Plus className="size-4" aria-hidden />
            공정 추가
          </Button>
        }
      >
        <ul aria-label="공정 목록" className="divide-y rounded-xl border bg-card">
          {processes.map((p) => {
            const preds = predecessorNames(p, project);
            return (
              <li key={p.id} className="flex min-h-14 items-center justify-between gap-2 py-2 pr-1 pl-4">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">
                    {p.name}
                    {p.is_custom && (
                      <span className="ml-1.5 text-[12px] text-muted-foreground">직접 입력</span>
                    )}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    작업일 {p.duration_days}일 · 선행: {preds || '없음'}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="icon" aria-label={`${p.name} 더보기`}>
                      <MoreVertical className="size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {p.is_custom && <DropdownMenuItem onSelect={() => setEditing(p)}>편집</DropdownMenuItem>}
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={processes.length <= 1}
                      onSelect={() => setDeleting(p)}
                    >
                      삭제
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </ResponsiveSheet>

      <AddProcessSheet open={addOpen} onOpenChange={setAddOpen} project={project} />
      {editing && (
        <CustomProcessSheet
          open
          onOpenChange={(o) => !o && setEditing(null)}
          project={project}
          process={editing}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`${deleting?.name ?? ''} 공정을 삭제할까요?`}
        description={`견적 ${deleting?.quotes.length ?? 0}건도 함께 삭제돼요.`}
        confirmLabel="삭제"
        destructive
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

/** 공정 추가 시트: P3-S와 같은 선택 목록(이미 있는 공정 제외) + 직접 입력 */
function AddProcessSheet({ open, onOpenChange, project }: SheetProps) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="공정 추가">
      {open && <AddProcessBody project={project} onDone={() => onOpenChange(false)} />}
    </ResponsiveSheet>
  );
}

function AddProcessBody({ project, onDone }: { project: ProjectDetail; onDone: () => void }) {
  const [query, setQuery] = useState('');
  const [keys, setKeys] = useState<Set<CatalogKey>>(new Set());
  const [customs, setCustoms] = useState<CustomProcessInput[]>([]);
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const existing = new Set(project.project_processes.map((p) => p.key));
  const q = query.trim();
  const rows = CATALOG.filter((c) => !existing.has(c.key) && (q === '' || c.name.includes(q)));
  const count = keys.size + customs.length;

  const add = useProjectWrite(
    (client, v: { selectedKeys: CatalogKey[]; customProcesses: CustomProcessInput[] }) =>
      addProcesses(client, v),
    {
      success: `공정 ${count}개를 추가했어요`,
      onDone,
      history: {
        projectId: project.id,
        entries: (v) =>
          processesAdded([
            ...v.selectedKeys.map((k) => CATALOG.find((c) => c.key === k)?.name ?? k),
            ...v.customProcesses.map((c) => c.name),
          ]),
      },
    },
  );

  const addCustom = () => {
    // 견적서에 이미 있는 공정 이름과도 겹치면 안 된다
    const taken = [...project.project_processes.map((p) => ({ name: p.name })), ...customs];
    const problem = validateCustomName(customName, taken);
    if (problem) return setCustomError(problem);
    setCustoms([
      ...customs,
      { key: newCustomKey(), name: customName.trim(), days: 1, preds: [...DEFAULT_CUSTOM_PREDS] },
    ]);
    setCustomName('');
    setCustomError(null);
  };

  return (
    <div className="flex min-h-0 flex-col">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="공정 검색"
          aria-label="공정 검색"
          className="pl-9"
        />
      </div>
      <div className="mt-2 max-h-[45dvh] divide-y overflow-y-auto">
        {rows.map((c) => (
          <CheckboxField
            key={c.key}
            checked={keys.has(c.key)}
            onCheckedChange={(on) => {
              const next = new Set(keys);
              if (on) next.add(c.key);
              else next.delete(c.key);
              setKeys(next);
            }}
            label={c.name}
          />
        ))}
        {customs.map((c) => (
          <CheckboxField
            key={c.key}
            checked
            onCheckedChange={() => setCustoms(customs.filter((x) => x.key !== c.key))}
            label={c.name}
            description="직접 입력"
          />
        ))}
        {rows.length + customs.length === 0 && (
          <p className="py-6 text-center text-[14px] text-muted-foreground">추가할 수 있는 공정이 없어요</p>
        )}
      </div>
      <Field label="직접 입력" error={customError ?? undefined} className="mt-3">
        {(p) => (
          <div className="flex gap-2">
            <Input
              {...p}
              value={customName}
              maxLength={20}
              placeholder="예: 탄성코트"
              onChange={(e) => {
                setCustomName(e.target.value);
                setCustomError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addCustom();
                }
              }}
            />
            <Button type="button" variant="outline" className="h-12 shrink-0" onClick={addCustom}>
              추가
            </Button>
          </div>
        )}
      </Field>
      <Button
        className="mt-3 mb-[env(safe-area-inset-bottom)]"
        disabled={count === 0}
        loading={add.isPending}
        onClick={() => add.mutate({ selectedKeys: [...keys], customProcesses: customs })}
      >
        {count}개 추가
      </Button>
    </div>
  );
}

/** 직접 입력 공정 편집: 이름 · 작업일 · 선행 공정 */
function CustomProcessSheet({
  open,
  onOpenChange,
  project,
  process,
}: SheetProps & { process: ProcessDetail }) {
  const [name, setName] = useState(process.name);
  const [days, setDays] = useState(process.duration_days);
  const [preds, setPreds] = useState<string[]>(process.pred_keys.filter((k) => k !== '*'));
  const [error, setError] = useState<string | null>(null);
  const others = [...project.project_processes]
    .filter((p) => p.id !== process.id)
    .sort((a, b) => a.sort_order - b.sort_order);

  const save = useProjectWrite(
    (client, v: { name: string; days: number; preds: string[] }) =>
      updateCustomProcess(client, process.id, v),
    {
      success: '공정을 수정했어요',
      onDone: () => onOpenChange(false),
      history: {
        projectId: project.id,
        entries: (v) =>
          customProcessEdited(
            process,
            v,
            (key) => project.project_processes.find((p) => p.key === key)?.name ?? key,
          ),
      },
    },
  );

  const submit = () => {
    const taken = others.map((p) => ({ name: p.name }));
    const problem = validateCustomName(name, taken);
    if (problem) return setError(problem);
    setError(null);
    save.mutate(
      { name, days, preds },
      { onError: (e) => e instanceof ScheduleCycleError && setError(CYCLE_MESSAGE) },
    );
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="공정 편집"
      footer={
        <Button loading={save.isPending} onClick={submit}>
          저장하기
        </Button>
      }
    >
      <div className="space-y-4 pb-2">
        <Field label="공정 이름" required>
          {(p) => <Input {...p} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <div>
          <span id="days-label" className="mb-1.5 block text-[14px] font-medium">
            작업일
          </span>
          <div
            className="inline-flex items-center gap-1 rounded-md border border-input bg-card"
            role="group"
            aria-labelledby="days-label"
          >
            <Button
              type="button"
              variant="icon"
              aria-label="작업일 하루 줄이기"
              disabled={days <= 1}
              onClick={() => setDays(days - 1)}
            >
              <Minus className="size-4" />
            </Button>
            <output className="money w-10 text-center text-[16px] font-semibold" aria-live="polite">
              {days}일
            </output>
            <Button
              type="button"
              variant="icon"
              aria-label="작업일 하루 늘리기"
              disabled={days >= 60}
              onClick={() => setDays(days + 1)}
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
        <fieldset>
          <legend className="mb-1 text-[14px] font-medium">선행 공정</legend>
          <p className="mb-1 text-[13px] text-muted-foreground">고른 공정이 끝난 뒤에 시작해요.</p>
          <div className="max-h-[35dvh] divide-y overflow-y-auto rounded-xl border px-3">
            {others.map((p) => (
              <CheckboxField
                key={p.id}
                checked={preds.includes(p.key)}
                onCheckedChange={(on) => setPreds(on ? [...preds, p.key] : preds.filter((k) => k !== p.key))}
                label={p.name}
              />
            ))}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-[13px] text-destructive">
            {error}
          </p>
        )}
      </div>
    </ResponsiveSheet>
  );
}
