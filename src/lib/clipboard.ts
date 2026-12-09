// 클립보드 복사·공유 헬퍼
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** 기기 공유 창을 띄우고, 없거나 닫히면 링크를 복사한다. 결과: shared | copied | failed */
export async function shareOrCopy(data: { title: string; text: string; url: string }) {
  if (navigator.share) {
    try {
      await navigator.share(data);
      return 'shared' as const;
    } catch {
      // 사용자가 공유 창을 닫은 경우 등: 복사로 대신한다
    }
  }
  return (await copyText(data.url)) ? ('copied' as const) : ('failed' as const);
}
