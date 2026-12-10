// 견적 첨부파일 데이터 접근: 목록은 견적서 조회에 메타데이터만 실리고, 썸네일·원본은 필요할 때 따로 가져온다
import type { ProjectClient } from '@/features/access/supabase';
import type { PreparedFile } from '@/features/files/prepare';
import type { QuoteFileRow } from '@/types/database';

/** 견적서 전체 조회에 함께 싣는 열(원본·썸네일 제외) */
export const FILE_META_COLUMNS = 'id,name,mime,size,width,height,pages,memo,created_by,created_at';

export type QuoteFileMeta = Pick<
  QuoteFileRow,
  'id' | 'name' | 'mime' | 'size' | 'width' | 'height' | 'pages' | 'memo' | 'created_by' | 'created_at'
>;

export const fileThumbsKey = (code: string | null, quoteId: string) => ['quote-file-thumbs', code, quoteId];
export const fileDataKey = (code: string | null, fileId: string) => ['quote-file-data', code, fileId];

/** 견적 하나의 썸네일(id → base64) */
export async function fetchThumbs(
  client: ProjectClient,
  quoteId: string,
): Promise<Record<string, string | null>> {
  const { data, error } = await client.from('quote_files').select('id,thumb').eq('quote_id', quoteId);
  if (error) throw new Error(error.message);
  return Object.fromEntries((data as { id: string; thumb: string | null }[]).map((r) => [r.id, r.thumb]));
}

/** 원본 한 개(base64) */
export async function fetchFileData(client: ProjectClient, fileId: string): Promise<string> {
  const { data, error } = await client.from('quote_files').select('data').eq('id', fileId).single();
  if (error) throw new Error(error.message);
  return (data as { data: string }).data;
}

/** 한 개씩 올린다(요청 하나가 너무 커지지 않게) */
export async function insertFiles(
  client: ProjectClient,
  target: { projectId: string; quoteId: string; nickname: string | null },
  files: (PreparedFile & { memo?: string })[],
) {
  for (const f of files) {
    const { error } = await client.from('quote_files').insert({
      project_id: target.projectId,
      quote_id: target.quoteId,
      name: f.name,
      mime: f.mime,
      size: f.size,
      width: f.width,
      height: f.height,
      pages: f.pages,
      memo: f.memo?.trim() || null,
      thumb: f.thumb,
      data: f.data,
      created_by: target.nickname,
    });
    if (error) throw new Error(error.message);
  }
}

/** 저장된 파일의 메모 수정 */
export async function updateFileMemos(client: ProjectClient, changes: { id: string; memo: string | null }[]) {
  for (const c of changes) {
    const { error } = await client.from('quote_files').update({ memo: c.memo }).eq('id', c.id);
    if (error) throw new Error(error.message);
  }
}

export async function deleteFiles(client: ProjectClient, ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await client.from('quote_files').delete().in('id', ids);
  if (error) throw new Error(error.message);
}
