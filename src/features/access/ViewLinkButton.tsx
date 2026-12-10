import { useState } from 'react';
import { Eye } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { fetchViewCode } from '@/features/access/api';
import { useAccess } from '@/features/access/accessContext';
import { shareOrCopy } from '@/lib/clipboard';
import { shareLinkFor } from '@/lib/shareCode';
import { notify, notifyError } from '@/lib/toast';

/**
 * 보기 전용 링크 공유: 서버에서 이 견적서의 보기 전용 코드를 받아(없으면 새로 발급) 링크를 공유·복사한다.
 * 받는 사람은 견적을 볼 수만 있고, 수정·공유코드·수정이력은 볼 수 없다.
 */
export function ViewLinkButton({ className }: { className?: string }) {
  const { client } = useAccess();
  const [loading, setLoading] = useState(false);

  const share = async () => {
    setLoading(true);
    try {
      const viewCode = await fetchViewCode(client);
      const r = await shareOrCopy({
        title: '우리집 견적서 (보기 전용)',
        text: '인테리어 견적서를 볼 수 있는 링크예요',
        url: shareLinkFor(viewCode),
      });
      if (r === 'copied') notify('보기 전용 링크를 복사했어요');
      else if (r === 'failed') notify('복사하지 못했어요');
    } catch {
      notifyError('링크를 만들지 못했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="outline" className={className} loading={loading} onClick={() => void share()}>
      <Eye className="size-4" aria-hidden />
      보기 전용 링크 공유
    </Button>
  );
}
