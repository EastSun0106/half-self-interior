import { useQuery } from '@tanstack/react-query';

import { useAccess } from '@/features/access/accessContext';
import { fetchMembers, membersKey } from '@/features/members/api';
import { uploadedAt } from '@/features/photos/model';

const PALETTE = [
  'bg-blue-600',
  'bg-amber-600',
  'bg-emerald-600',
  'bg-rose-600',
  'bg-violet-600',
  'bg-cyan-700',
];

/** 설정 "함께 쓰는 사람 · N명": 닉네임과 연결일시 목록 (수정 가능한 코드에서만 보인다) */
export function MembersGroup() {
  const { client, code, nickname, canEdit } = useAccess();
  const { data, isPending, isError } = useQuery({
    queryKey: membersKey(code),
    queryFn: () => fetchMembers(client),
    enabled: canEdit && !!code,
  });
  if (!canEdit) return null;

  const members = data ?? [];
  return (
    <section aria-label="함께 쓰는 사람">
      <h2 className="mb-2 px-1 text-[13px] font-semibold text-muted-foreground">
        함께 쓰는 사람{data ? ` · ${members.length}명` : ''}
      </h2>
      <div className="divide-y rounded-xl border bg-card">
        {isPending && <p className="px-4 py-4 text-[13px] text-muted-foreground">불러오는 중…</p>}
        {isError && <p className="px-4 py-4 text-[13px] text-destructive">목록을 불러오지 못했어요</p>}
        {members.map((m, i) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            <span
              aria-hidden
              className={`grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-bold text-white ${PALETTE[i % PALETTE.length]}`}
            >
              {[...m.nickname][0]}
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-[15px] font-semibold">
                <span className="truncate">{m.nickname}</span>
                {m.nickname === nickname && (
                  <span className="tag shrink-0 bg-primary/10 text-primary">나</span>
                )}
                {i === 0 && (
                  <span className="tag shrink-0 bg-neutral text-neutral-foreground">처음 만든 사람</span>
                )}
              </span>
              <span className="block text-[13px] text-muted-foreground">{uploadedAt(m.created_at)} 연결</span>
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 px-1 text-[13px] text-muted-foreground">
        보기 전용 링크로 보는 사람은 닉네임이 없어 세지 않아요.
      </p>
    </section>
  );
}
