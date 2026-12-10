import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';

import { checkShareCode } from '@/features/access/api';
import { useAccess, type StartLocationState } from '@/features/access/accessContext';
import { isValidCode, normalizeCode } from '@/lib/shareCode';
import { notifyError } from '@/lib/toast';

/**
 * P2 공유 링크 /join/:code (5.2): 코드 검증 → 저장 → 주소에서 코드를 지우고 / 로 이동.
 * 실패하면 /start 로 보내 입력창에 코드를 채우고 오류를 보여 준다.
 */
export function JoinPage() {
  const { code: param = '' } = useParams();
  const navigate = useNavigate();
  const { client, setCode } = useAccess();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // StrictMode 이중 실행 방지
    started.current = true;

    const code = normalizeCode(param);
    // 주소창에서 코드를 즉시 지운다(8.3)
    window.history.replaceState(window.history.state, '', '/join');

    const toStart = (extra: StartLocationState) =>
      navigate('/start', { replace: true, state: { prefill: code, ...extra } satisfies StartLocationState });

    if (!isValidCode(code)) {
      toStart({ error: 'notFound' });
      return;
    }

    checkShareCode(client, code)
      .then((role) => {
        if (!role) return toStart({ error: 'notFound' });
        setCode(code, role);
        navigate('/', { replace: true });
      })
      .catch(() => {
        notifyError('연결이 원활하지 않아요');
        toStart({});
      });
  }, [param, client, navigate, setCode]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5" aria-busy="true">
      <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
      <p className="text-[15px] text-muted-foreground">견적서를 여는 중이에요</p>
    </main>
  );
}
