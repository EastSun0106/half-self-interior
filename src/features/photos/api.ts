// 시공 사진 데이터 접근: 목록(메타데이터)은 견적서 조회에 실리고, 썸네일·원본은 필요할 때 따로 가져온다
import type { ProjectClient } from '@/features/access/supabase';
import type { PreparedFile } from '@/features/files/prepare';
import type { PhotoPhase, ProcessPhotoRow } from '@/types/database';

/** 견적서 전체 조회에 함께 싣는 열(원본·썸네일 제외) */
export const PHOTO_META_COLUMNS =
  'id,process_id,phase,place,memo,mime,size,width,height,created_by,created_at';

export type PhotoMeta = Pick<
  ProcessPhotoRow,
  | 'id'
  | 'process_id'
  | 'phase'
  | 'place'
  | 'memo'
  | 'mime'
  | 'size'
  | 'width'
  | 'height'
  | 'created_by'
  | 'created_at'
>;

export const photoThumbsKey = (code: string | null) => ['photo-thumbs', code];
export const photoDataKey = (code: string | null, id: string) => ['photo-data', code, id];

/** 이 견적서의 모든 사진 썸네일(id → base64). 권한 정책이 견적서 단위로 거른다 */
export async function fetchPhotoThumbs(client: ProjectClient): Promise<Record<string, string | null>> {
  const { data, error } = await client.from('process_photos').select('id,thumb');
  if (error) throw new Error(error.message);
  return Object.fromEntries((data as { id: string; thumb: string | null }[]).map((r) => [r.id, r.thumb]));
}

/** 원본 한 장(base64) */
export async function fetchPhotoData(client: ProjectClient, id: string): Promise<string> {
  const { data, error } = await client.from('process_photos').select('data').eq('id', id).single();
  if (error) throw new Error(error.message);
  return (data as { data: string }).data;
}

export type PhotoTarget = {
  projectId: string;
  processId: string;
  phase: PhotoPhase;
  place: string;
  memo: string | null;
  nickname: string | null;
};

/** 한 장씩 올린다(요청 하나가 너무 커지지 않게). 올린 날짜는 DB가 채운다 */
export async function insertPhotos(client: ProjectClient, target: PhotoTarget, files: PreparedFile[]) {
  for (const f of files) {
    const { error } = await client.from('process_photos').insert({
      project_id: target.projectId,
      process_id: target.processId,
      phase: target.phase,
      place: target.place,
      memo: target.memo,
      mime: f.mime as ProcessPhotoRow['mime'],
      size: f.size,
      width: f.width,
      height: f.height,
      thumb: f.thumb,
      data: f.data,
      created_by: target.nickname,
    });
    if (error) throw new Error(error.message);
  }
}

export type PhotoPatch = Pick<ProcessPhotoRow, 'phase' | 'place' | 'memo'>;

export async function updatePhoto(client: ProjectClient, id: string, patch: PhotoPatch) {
  const { error } = await client.from('process_photos').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deletePhoto(client: ProjectClient, id: string) {
  const { error } = await client.from('process_photos').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
