import { Checkbox } from '@/components/ui/checkbox';

/** 부가세 별도 체크(5.6 4번): 박스 전체가 <label>, 기본 해제 */
export function VatCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-info-foreground/30 bg-info/40 p-3">
      <Checkbox
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
        aria-describedby="vat-help"
        className="mt-0.5"
      />
      <span>
        <span className="block text-[15px] font-semibold">부가세 별도</span>
        <span id="vat-help" className="mt-0.5 block text-[13px] text-muted-foreground">
          견적 금액에 부가세가 빠져 있으면 체크하세요. 체크 합계에 10%를 더해 최종 금액을 계산해요.
        </span>
      </span>
    </label>
  );
}
