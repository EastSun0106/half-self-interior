// 토스트 헬퍼: 결과 알림, 오류는 [다시 시도] 버튼 포함 (5.0)
import { toast } from 'sonner';

export function notify(message: string) {
  toast(message);
}

export function notifyError(message: string, onRetry?: () => void) {
  toast.error(message, onRetry ? { action: { label: '다시 시도', onClick: onRetry } } : undefined);
}
