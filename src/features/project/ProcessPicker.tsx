import { useState, type KeyboardEvent } from 'react';
import { Search } from 'lucide-react';

import { CheckboxField } from '@/components/app/CheckboxField';
import { Chip } from '@/components/app/Chip';
import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CustomProcessInput } from '@/features/timeline/schedule';
import { CATALOG, PROCESS_PRESETS, type CatalogKey } from '@/features/timeline/catalog';
import { DEFAULT_CUSTOM_PREDS, newCustomKey } from '@/features/timeline/schedule';
import { validateCustomName } from '@/features/project/schemas';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';

export type ProcessSelection = {
  selectedKeys: CatalogKey[];
  customProcesses: CustomProcessInput[];
};

type ProcessPickerProps = ProcessSelection & {
  onChange: (next: ProcessSelection) => void;
  /** 견적서에 이미 있어 고를 수 없는 공정(설정의 공정 추가에서 사용) */
  excludeKeys?: readonly string[];
  error?: string;
  /** 첫 오류 필드 포커스용 id */
  id?: string;
  describedBy?: string;
};

/** 카탈로그 순서대로 정렬 */
const sortKeys = (keys: Iterable<CatalogKey>) =>
  CATALOG.map((c) => c.key).filter((k) => new Set(keys).has(k));

/**
 * 필요 공정 선택(5.3 4번): 프리셋 칩 → 카탈로그 칩 17개 → 직접 입력.
 * 모바일은 칩 영역을 누르면 하단 시트(5.3.2), 데스크톱은 칩을 바로 누른다.
 */
export function ProcessPicker({
  selectedKeys,
  customProcesses,
  onChange,
  excludeKeys = [],
  error,
  id,
  describedBy,
}: ProcessPickerProps) {
  const isDesktop = useIsDesktop();
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const catalog = CATALOG.filter((c) => !excludeKeys.includes(c.key));
  const selected = new Set(selectedKeys);

  const toggle = (key: CatalogKey) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange({ selectedKeys: sortKeys(next), customProcesses });
  };

  const applyPreset = (keys: readonly CatalogKey[]) =>
    onChange({ selectedKeys: sortKeys(keys.filter((k) => !excludeKeys.includes(k))), customProcesses });

  const addCustom = () => {
    const problem = validateCustomName(customName, customProcesses);
    if (problem) {
      setCustomError(problem);
      return;
    }
    onChange({
      selectedKeys,
      customProcesses: [
        ...customProcesses,
        { key: newCustomKey(), name: customName.trim(), days: 1, preds: [...DEFAULT_CUSTOM_PREDS] },
      ],
    });
    setCustomName('');
    setCustomError(null);
  };

  const removeCustom = (key: string) =>
    onChange({ selectedKeys, customProcesses: customProcesses.filter((c) => c.key !== key) });

  const onCustomKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCustom();
    }
  };

  const chips = catalog.map((c) => (
    <Chip
      key={c.key}
      pressed={selected.has(c.key)}
      onClick={isDesktop ? () => toggle(c.key) : undefined}
      decorative={!isDesktop}
    >
      {c.name}
    </Chip>
  ));

  return (
    <div id={id} tabIndex={-1} aria-describedby={describedBy} className="space-y-3 outline-none">
      <div className="flex flex-wrap gap-2" role="group" aria-label="공정 프리셋">
        {PROCESS_PRESETS.map((p) => (
          <Chip key={p.label} onClick={() => applyPreset(p.keys)} className="border-dashed">
            {p.label}
          </Chip>
        ))}
      </div>

      {isDesktop ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="공정 목록">
          {chips}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className={cn(
            'press-row flex w-full flex-wrap gap-2 rounded-xl border border-dashed hover:bg-accent/30 border-input p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
            error && 'border-destructive',
          )}
        >
          {/* 접근성 이름 = 안내 + 보이는 칩 글자(보이는 글자가 이름에 포함되도록) */}
          <span className="sr-only">
            공정 선택 열기, {selectedKeys.length + customProcesses.length}개 선택됨:
          </span>
          {chips}
        </button>
      )}

      {customProcesses.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="직접 입력한 공정">
          {customProcesses.map((c) => (
            <Chip key={c.key} pressed onRemove={() => removeCustom(c.key)} removeLabel={`${c.name} 삭제`}>
              {c.name}
            </Chip>
          ))}
        </div>
      )}

      <div>
        <div className="flex gap-2">
          <Input
            value={customName}
            onChange={(e) => {
              setCustomName(e.target.value);
              setCustomError(null);
            }}
            onKeyDown={onCustomKeyDown}
            placeholder="목록에 없는 공정 직접 입력"
            aria-label="직접 입력 공정 이름"
            aria-invalid={customError ? true : undefined}
            aria-describedby={customError ? 'custom-process-error' : undefined}
            maxLength={20}
          />
          <Button type="button" variant="outline" className="h-12 shrink-0" onClick={addCustom}>
            추가
          </Button>
        </div>
        {customError && (
          <p id="custom-process-error" role="alert" className="mt-1 text-[13px] text-destructive">
            {customError}
          </p>
        )}
      </div>

      {!isDesktop && (
        <ProcessSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          catalogKeys={catalog.map((c) => c.key)}
          value={{ selectedKeys, customProcesses }}
          onDone={(next) => {
            onChange(next);
            setSheetOpen(false);
          }}
        />
      )}
    </div>
  );
}

type ProcessSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalogKeys: CatalogKey[];
  value: ProcessSelection;
  onDone: (next: ProcessSelection) => void;
};

/** P3-S 공정 선택 시트(5.3.2): 검색 + 체크박스 행 + 직접 입력 공정, [N개 선택 완료] */
function ProcessSheet({ open, onOpenChange, catalogKeys, value, onDone }: ProcessSheetProps) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="공정 선택">
      {/* 열 때마다 현재 선택으로 초안을 새로 만든다 */}
      {open && <ProcessSheetBody catalogKeys={catalogKeys} value={value} onDone={onDone} />}
    </ResponsiveSheet>
  );
}

function ProcessSheetBody({ catalogKeys, value, onDone }: Omit<ProcessSheetProps, 'open' | 'onOpenChange'>) {
  const [query, setQuery] = useState('');
  const [keys, setKeys] = useState(() => new Set(value.selectedKeys));
  const [customKeys, setCustomKeys] = useState(() => new Set(value.customProcesses.map((c) => c.key)));

  const q = query.trim();
  const rows = CATALOG.filter((c) => catalogKeys.includes(c.key) && (q === '' || c.name.includes(q)));
  const customs = value.customProcesses.filter((c) => q === '' || c.name.includes(q));
  const count = keys.size + customKeys.size;

  const flip = <T,>(set: Set<T>, item: T) => {
    const next = new Set(set);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    return next;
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
      <div className="mt-2 max-h-[55dvh] divide-y overflow-y-auto">
        {rows.map((c) => (
          <CheckboxField
            key={c.key}
            checked={keys.has(c.key)}
            onCheckedChange={() => setKeys((s) => flip(s, c.key))}
            label={c.name}
          />
        ))}
        {customs.map((c) => (
          <CheckboxField
            key={c.key}
            checked={customKeys.has(c.key)}
            onCheckedChange={() => setCustomKeys((s) => flip(s, c.key))}
            label={c.name}
            description="직접 입력"
          />
        ))}
        {rows.length + customs.length === 0 && (
          <p className="py-6 text-center text-[14px] text-muted-foreground">찾는 공정이 없어요</p>
        )}
      </div>
      <Button
        type="button"
        className="mt-3 mb-[env(safe-area-inset-bottom)]"
        onClick={() =>
          onDone({
            selectedKeys: sortKeys(keys),
            customProcesses: value.customProcesses.filter((c) => customKeys.has(c.key)),
          })
        }
      >
        {count}개 선택 완료
      </Button>
    </div>
  );
}
