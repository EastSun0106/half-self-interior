import { useState } from 'react';
import { Plus } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/app/Segmented';
import { PHASE_OPTIONS, PLACE_MAX } from '@/features/photos/model';
import type { PhotoPhase } from '@/types/database';
import { cn } from '@/lib/utils';

/** 시점 고르기(공사 전·중·후) */
export function PhaseField({ value, onChange }: { value: PhotoPhase; onChange: (v: PhotoPhase) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-[15px] font-semibold">언제 찍은 사진인가요?</span>
      <Segmented
        ariaLabel="사진 시점"
        className="grid-cols-3"
        value={value}
        onValueChange={onChange}
        options={PHASE_OPTIONS}
      />
    </div>
  );
}

/** 장소 고르기: 칩 + 직접 입력 */
export function PlaceField({
  value,
  onChange,
  choices,
}: {
  value: string;
  onChange: (v: string) => void;
  choices: string[];
}) {
  const [typing, setTyping] = useState(() => value !== '' && !choices.includes(value));
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold">어디인가요?</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => {
          const on = !typing && c === value;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setTyping(false);
                onChange(c);
              }}
              className={cn(
                'h-10 rounded-full border px-3.5 text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
              )}
            >
              {c}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={typing}
          onClick={() => {
            setTyping(true);
            onChange('');
          }}
          className={cn(
            'inline-flex h-10 items-center gap-1 rounded-full border border-dashed px-3.5 text-[14px] font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring',
            typing && 'border-primary bg-secondary',
          )}
        >
          <Plus className="size-4" aria-hidden />
          직접 입력
        </button>
      </div>
      {typing && (
        <Input
          autoFocus
          aria-label="장소 직접 입력"
          placeholder="예: 드레스룸, 다용도실"
          maxLength={PLACE_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2"
        />
      )}
    </fieldset>
  );
}
