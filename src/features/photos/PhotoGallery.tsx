import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { useAccess } from '@/features/access/accessContext';
import { photoDeleted } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import { deletePhoto, photoThumbsKey } from '@/features/photos/api';
import { placeChoices } from '@/features/photos/model';
import { PhotoEditSheet } from '@/features/photos/PhotoEditSheet';
import { PhotoViewer, type ViewerPhoto } from '@/features/photos/PhotoViewer';
import type { ProjectDetail } from '@/features/project/api';
import { projectQueryKey } from '@/features/project/useProject';
import { notify, notifyError } from '@/lib/toast';

/** 사진 뷰어 + (편집 권한이 있으면) 고치기 시트·삭제 확인. 공정 상세와 현장 앨범이 함께 쓴다 */
export function PhotoGallery({
  project,
  photos,
  index,
  onIndexChange,
}: {
  project: ProjectDetail;
  photos: ViewerPhoto[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
}) {
  const { client, code, canEdit } = useAccess();
  const queryClient = useQueryClient();
  const log = useChangeLog();
  const [editing, setEditing] = useState<ViewerPhoto | null>(null);
  const [deleting, setDeleting] = useState<ViewerPhoto | null>(null);
  const editingProcess = project.project_processes.find((p) => p.id === editing?.process_id);

  const remove = useMutation({
    mutationFn: async (photo: ViewerPhoto) => {
      await deletePhoto(client, photo.id);
      await log(project.id, photoDeleted(photo.processName, photo));
    },
    onSuccess: async () => {
      // 지운 사진 자리에 다음 사진이 오도록(마지막이면 앞 사진, 하나뿐이면 닫기)
      const left = photos.length - 1;
      onIndexChange(left === 0 || index === null ? null : Math.min(index, left - 1));
      setDeleting(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: projectQueryKey(code) }),
        queryClient.invalidateQueries({ queryKey: photoThumbsKey(code) }),
      ]);
      notify('사진을 삭제했어요');
    },
    onError: () => notifyError('삭제하지 못했어요'),
  });

  return (
    <>
      <PhotoViewer
        photos={photos}
        index={index}
        onIndexChange={onIndexChange}
        onEdit={canEdit ? setEditing : undefined}
        onDelete={canEdit ? setDeleting : undefined}
      />
      <PhotoEditSheet
        projectId={project.id}
        processName={editing?.processName ?? ''}
        photo={editing}
        choices={placeChoices(editingProcess?.process_photos ?? [])}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="이 사진을 삭제할까요?"
        description={
          deleting ? `${deleting.processName} · ${deleting.place} 사진이 모두에게서 지워져요` : undefined
        }
        confirmLabel="삭제"
        destructive
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </>
  );
}
