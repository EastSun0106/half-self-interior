import { useState, type ReactNode } from 'react';
import { ChevronRight, FileText, MoreVertical, Plus } from 'lucide-react';

import { AppBar } from '@/components/app/AppBar';
import { BottomBar, BottomBarSpacer } from '@/components/app/BottomBar';
import { Card } from '@/components/app/Card';
import { CardSkeleton } from '@/components/app/CardSkeleton';
import { CheckboxField } from '@/components/app/CheckboxField';
import { Chip } from '@/components/app/Chip';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { EmptyState } from '@/components/app/EmptyState';
import { Field } from '@/components/app/Field';
import { Money } from '@/components/app/Money';
import { NativeSelect } from '@/components/app/NativeSelect';
import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { ScheduleTag } from '@/components/app/ScheduleTag';
import { SectionTitle } from '@/components/app/SectionTitle';
import { Segmented } from '@/components/app/Segmented';
import { StatusBadge } from '@/components/app/StatusBadge';
import { VatTag } from '@/components/app/VatTag';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatManwon } from '@/lib/format';
import { notify, notifyError } from '@/lib/toast';

/** 스토리 묶음: 제목 + 내용 */
function Story({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

const WALLPAPER_GROUPS = [
  { label: '도배 추천 항목', options: ['실크벽지', '합지벽지', '천장 도배'] },
  { label: '공통', options: ['자재비', '인건비'] },
] as const;

/**
 * 개발 모드 전용 컴포넌트 스토리(/__ui): 명세 5.0 컴포넌트 표의 상태를 한 화면에서 확인한다.
 * 프로덕션 빌드에는 포함되지 않는다(router.tsx 참고).
 */
export default function UiPage() {
  const [chips, setChips] = useState<string[]>(['도배']);
  const [segment, setSegment] = useState<'a' | 'b'>('a');
  const [checked, setChecked] = useState(true);
  const [vatExcluded, setVatExcluded] = useState(false);
  const [item, setItem] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [skeletonKey, setSkeletonKey] = useState(0);

  const toggleChip = (name: string) =>
    setChips((prev) => (prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]));

  return (
    <>
      <AppBar
        title="컴포넌트 스토리"
        actions={
          <Button variant="icon" aria-label="더보기">
            <MoreVertical className="size-5" />
          </Button>
        }
      />
      <main className="space-y-3 px-4 pt-3 pb-6">
        <p className="text-[13px] text-muted-foreground">
          개발 모드 전용 화면이에요. 명세 5.0 컴포넌트 상태를 모아 보여 줘요.
        </p>

        <Story title="Card">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-[17px] font-semibold">기본 카드</span>
              <StatusBadge status="none" />
            </div>
          </Card>
          <Card selected>
            <div className="flex items-center justify-between">
              <span className="text-[17px] font-semibold">선택된 카드</span>
              <span className="badge-status badge-selected">메인에 표시 중</span>
            </div>
          </Card>
        </Story>

        <Story title="Button">
          <Button>저장하기</Button>
          <Button disabled>비활성</Button>
          <Button
            loading={loading}
            onClick={() => {
              setLoading(true);
              window.setTimeout(() => setLoading(false), 1500);
            }}
          >
            {loading ? '확인하고 있어요' : '처리 중 상태 보기(1.5초)'}
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline">수정</Button>
            <Button variant="outline" disabled>
              비활성
            </Button>
            <Button variant="destructive">삭제</Button>
            <Button variant="icon" aria-label="더보기">
              <MoreVertical className="size-5" />
            </Button>
            <Button variant="text">전체 선택</Button>
          </div>
          <Button variant="fab" className="self-start">
            <Plus className="size-5" aria-hidden />
            견적 등록
          </Button>
        </Story>

        <Story title="Input · Label · 도움말/오류">
          <Field label="업체명" required help="견적서에 적힌 업체 이름을 넣어 주세요">
            {(p) => <Input {...p} placeholder="예: ○○인테리어" />}
          </Field>
          <Field label="연락처" error="연락처 형식을 확인해 주세요">
            {(p) => <Input {...p} type="tel" defaultValue="010-12" />}
          </Field>
          <Field label="평형" required>
            {(p) => (
              <div className="relative">
                <Input {...p} inputMode="numeric" defaultValue="32" className="pr-10" />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
                  평
                </span>
              </div>
            )}
          </Field>
          <Field label="메모">{(p) => <Textarea {...p} placeholder="메모를 남겨 주세요" />}</Field>
        </Story>

        <Story title="Select (네이티브 + optgroup)">
          <Field label="견적 항목" error={item === '' ? '항목을 골라 주세요' : undefined}>
            {(p) => (
              <NativeSelect
                {...p}
                value={item}
                onChange={(e) => setItem(e.target.value)}
                placeholder="항목 선택"
                groups={WALLPAPER_GROUPS}
                trailing={{ value: '__custom__', label: '직접 입력' }}
              />
            )}
          </Field>
        </Story>

        <Story title="Checkbox">
          <CheckboxField
            checked={checked}
            onCheckedChange={setChecked}
            label="저장 후 이 견적을 메인에 표시"
          />
          <label className="flex items-start gap-3 rounded-xl border border-info-foreground/30 bg-info/40 p-3">
            <Checkbox
              checked={vatExcluded}
              onCheckedChange={(v) => setVatExcluded(v === true)}
              className="mt-0.5"
            />
            <span>
              <span className="block font-semibold">부가세 별도</span>
              <span className="mt-0.5 block text-[13px] text-muted-foreground">
                견적 금액에 부가세가 빠져 있으면 체크하세요. 체크 합계에 10%를 더해 최종 금액을 계산해요.
              </span>
            </span>
          </label>
        </Story>

        <Story title="Chip">
          <div className="flex flex-wrap gap-2">
            {['철거', '설비', '도배', '장판'].map((name) => (
              <Chip key={name} pressed={chips.includes(name)} onClick={() => toggleChip(name)}>
                {name}
              </Chip>
            ))}
            <Chip pressed onRemove={() => notify('직접 입력 공정을 지웠어요')} removeLabel="탄성코트 삭제">
              탄성코트
            </Chip>
          </div>
        </Story>

        <Story title="Segmented">
          <Segmented
            ariaLabel="마감 순서"
            value={segment}
            onValueChange={setSegment}
            options={[
              { value: 'a', label: '마루→도배→가구' },
              { value: 'b', label: '가구 먼저' },
            ]}
          />
        </Story>

        <Story title="상태 배지 · 태그">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="none" />
            <StatusBadge status="pending" quoteCount={2} />
            <StatusBadge status="selected" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ScheduleTag kind="default" />
            <ScheduleTag kind="partial" />
            <VatTag excluded />
            <VatTag excluded={false} />
          </div>
        </Story>

        <Story title="금액">
          <Card>
            <p className="text-[13px] text-muted-foreground">선택 공정 합계 (부가세 포함)</p>
            <div aria-live="polite">
              <Money value={12_340_000} size="xl" />
            </div>
            <p className="text-[13px] text-muted-foreground">{formatManwon(12_340_000)}</p>
            <div className="mt-3 flex items-center justify-between border-t pt-3">
              <Money value={3_300_000} className="text-[20px] font-bold" />
              <VatTag excluded />
            </div>
            <p className="text-[12px] text-muted-foreground">공급가 3,000,000 + 부가세 300,000</p>
          </Card>
        </Story>

        <Story title="Sheet · Dialog · AlertDialog">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setSheetOpen(true)}>
              시트 열기
            </Button>
            <Button variant="outline" onClick={() => setConfirmOpen(true)}>
              확인 대화상자
            </Button>
          </div>
          <p className="text-[13px] text-muted-foreground">
            시트는 1024px 미만에서 하단 시트, 이상에서 Dialog로 열려요.
          </p>
        </Story>

        <Story title="Toast">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => notify('견적을 저장했어요')}>
              일반 토스트
            </Button>
            <Button
              variant="outline"
              onClick={() => notifyError('연결이 원활하지 않아요', () => notify('다시 시도했어요'))}
            >
              오류 토스트
            </Button>
          </div>
        </Story>

        <Story title="Skeleton (300ms 지연 후 표시)">
          <Button variant="outline" onClick={() => setSkeletonKey((k) => k + 1)}>
            다시 보기
          </Button>
          <CardSkeleton key={skeletonKey} count={2} />
        </Story>

        <Story title="빈 상태">
          <Card>
            <EmptyState
              icon={FileText}
              message="아직 등록한 견적이 없어요"
              action={
                <Button variant="outline">
                  <Plus className="size-4" aria-hidden />
                  견적 등록
                </Button>
              }
            />
          </Card>
        </Story>

        <Story title="설정 행 그룹">
          <div className="divide-y rounded-xl border bg-card">
            <button
              type="button"
              className="flex min-h-14 w-full items-center justify-between px-4 py-3 text-left"
            >
              <span>
                <span className="block">기본 정보 수정</span>
                <span className="block text-[13px] text-muted-foreground">
                  ○○아파트 · 32평 · 착공 3/8(월)
                </span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </button>
            <div className="flex min-h-14 items-center justify-between px-4 py-3 opacity-60">
              <span>공유코드 변경</span>
              <span className="tag bg-neutral text-neutral-foreground">준비 중</span>
            </div>
          </div>
        </Story>

        <BottomBarSpacer />
      </main>

      <BottomBar>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-muted-foreground">선택 공정 합계 · 미선정 1개</p>
            <Money value={5_100_000} className="text-[18px] font-bold" />
          </div>
          <Button variant="outline">요약 보기</Button>
        </div>
      </BottomBar>

      <ResponsiveSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="공정 선택"
        footer={<Button onClick={() => setSheetOpen(false)}>3개 선택 완료</Button>}
      >
        <div className="divide-y">
          {['철거', '설비', '방통(바닥 미장)', '샷시(창호)'].map((name) => (
            <CheckboxField
              key={name}
              checked={chips.includes(name)}
              onCheckedChange={() => toggleChip(name)}
              label={name}
            />
          ))}
        </div>
      </ResponsiveSheet>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="이 견적을 삭제할까요?"
        description="항목 3개도 함께 삭제돼요."
        confirmLabel="삭제"
        destructive
        onConfirm={() => notify('견적을 삭제했어요')}
      />
    </>
  );
}
