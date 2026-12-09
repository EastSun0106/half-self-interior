import type { ComponentProps } from 'react';

import { NativeSelect } from '@/components/app/NativeSelect';
import { CUSTOM_OPTION, itemOptionGroups } from '@/features/quotes/itemPresets';

type ItemSelectProps = Omit<ComponentProps<typeof NativeSelect>, 'groups' | 'trailing' | 'placeholder'> & {
  processKey: string;
  processName: string;
};

/** 견적 항목 셀렉트(5.6): "항목 선택" → {공정} 추천 항목 → 공통 → 직접 입력 */
export function ItemSelect({ processKey, processName, ...props }: ItemSelectProps) {
  return (
    <NativeSelect
      {...props}
      placeholder="항목 선택"
      groups={itemOptionGroups(processKey, processName)}
      trailing={{ value: CUSTOM_OPTION, label: '직접 입력' }}
    />
  );
}
