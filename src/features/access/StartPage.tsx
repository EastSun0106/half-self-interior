import { useRef, useState, type ChangeEvent, type ClipboardEvent, type FormEvent } from 'react';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';

import { Card } from '@/components/app/Card';
import { SectionTitle } from '@/components/app/SectionTitle';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/input';
import { checkShareCode } from '@/features/access/api';
import { useAccess, type StartLocationState } from '@/features/access/accessContext';
import { RecentList } from '@/features/access/RecentList';
import { getRecent, removeRecent } from '@/features/access/storage';
import { notify, notifyError } from '@/lib/toast';
import { CODE_LENGTH, formatCode, hasForbiddenChar, isValidCode, normalizeCode } from '@/lib/shareCode';
import { cn } from '@/lib/utils';

const HELP = '견적서를 만든 분께 받은 8자리 코드를 넣어 주세요';
const NOT_FOUND = '코드를 찾을 수 없어요. 다시 확인해 주세요.';
const FORBIDDEN = '0, 1, I, L, O는 코드에 쓰이지 않아요';

/** P1 진입 /start (5.1): 공유코드로 참여 | 새 견적서 만들기 | 최근 견적서 */
export function StartPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as StartLocationState;
  const { client, setCode } = useAccess();

  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(() => (state.prefill ? formatCode(state.prefill) : ''));
  const [notFound, setNotFound] = useState(state.error === 'notFound');
  const [checking, setChecking] = useState(false);
  const [recent, setRecent] = useState(getRecent);

  const forbidden = hasForbiddenChar(value);
  const ready = isValidCode(value) && !checking;
  const error = forbidden ? FORBIDDEN : notFound ? NOT_FOUND : undefined;

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    // 입력·붙여넣기 모두: 대문자화, 공백·하이픈 제거 후 4자 뒤 하이픈
    setValue(formatCode(normalizeCode(e.target.value).slice(0, CODE_LENGTH)));
    setNotFound(false);
  };

  // 붙여넣기: maxLength(9)에 잘리기 전에 공백·하이픈을 지우고 다시 포맷한다
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setValue(formatCode(normalizeCode(e.clipboardData.getData('text')).slice(0, CODE_LENGTH)));
    setNotFound(false);
  };

  const join = async (raw: string) => {
    const code = normalizeCode(raw);
    if (!isValidCode(code)) return;
    setChecking(true);
    setNotFound(false);
    try {
      const role = await checkShareCode(client, code);
      if (!role) {
        setNotFound(true);
        // 입력값 유지 + 전체 선택해 바로 고쳐 쓸 수 있게
        requestAnimationFrame(() => inputRef.current?.select());
        return;
      }
      setCode(code, role);
      navigate('/', { replace: true });
    } catch {
      notifyError('연결이 원활하지 않아요', () => void join(code));
    } finally {
      setChecking(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void join(value);
  };

  const openRecent = (code: string) => {
    setValue(formatCode(code));
    void join(code);
  };

  const onRemove = (code: string) => {
    setRecent(removeRecent(code));
    notify('최근 목록에서 지웠어요');
  };

  return (
    <main className="px-5 pt-12 pb-10">
      <header>
        <p className="text-[13px] font-semibold text-primary">반셀프 인테리어</p>
        <h1 className="mt-1 text-[26px] leading-tight font-bold">우리집 견적서</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          공정마다 업체 견적을 비교하고, 전체 공정표와 총액을 한눈에 봐요.
        </p>
      </header>

      {state.invalidated && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2 rounded-xl bg-warning px-4 py-3 text-[14px] text-warning-foreground"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          공유코드가 더 이상 유효하지 않아요
        </div>
      )}

      <div className="mt-8 grid gap-3 lg:grid-cols-2 lg:gap-4">
        <Card>
          <form onSubmit={onSubmit} noValidate>
            <label htmlFor="share-code" className="mb-1.5 block text-[14px] font-medium">
              공유코드로 참여
            </label>
            <input
              ref={inputRef}
              id="share-code"
              value={value}
              onChange={onChange}
              onPaste={onPaste}
              placeholder="XXXX-XXXX"
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={9}
              aria-invalid={error ? true : undefined}
              aria-describedby="share-code-message"
              className={cn(inputClass, 'text-center text-[20px] font-semibold tracking-[0.2em] uppercase')}
            />
            <p
              id="share-code-message"
              role={error ? 'alert' : undefined}
              className={cn('mt-1 text-[13px]', error ? 'text-destructive' : 'text-muted-foreground')}
            >
              {error ?? HELP}
            </p>
            <Button type="submit" className="mt-4" disabled={!ready && !checking} loading={checking}>
              {checking ? '확인하고 있어요' : '참여하기'}
            </Button>
          </form>
        </Card>

        <Link
          to="/new"
          className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-labelledby="new-project-title"
          aria-describedby="new-project-desc"
        >
          <Card className="lift flex h-full items-center gap-3 hover:bg-accent/50">
            <span className="min-w-0 flex-1">
              <span id="new-project-title" className="block text-[17px] font-semibold">
                새 견적서 만들기
              </span>
              <span id="new-project-desc" className="mt-1 block text-[14px] text-muted-foreground">
                기본 정보만 넣으면 표준 공정표를 만들어 드려요
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Card>
        </Link>
      </div>

      {recent.length > 0 && (
        <section>
          <SectionTitle>최근 견적서</SectionTitle>
          <RecentList items={recent} onOpen={openRecent} onRemove={onRemove} disabled={checking} />
        </section>
      )}
    </main>
  );
}
