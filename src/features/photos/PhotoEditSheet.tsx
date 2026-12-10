import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ResponsiveSheet } from '@/components/app/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/features/access/accessContext';
import { photoEdited } from '@/features/history/diff';
import { useChangeLog } from '@/features/history/useChangeLog';
import { updatePhoto, type PhotoMeta } from '@/features/photos/api';
import { PHOTO_MEMO_MAX, uploadedLine } from '@/features/photos/model';
import { PhaseField, PlaceField } from '@/features/photos/PhotoFields';
import { projectQueryKey } from '@/features/project/useProject';
import { notify, notifyError } from '@/lib/toast';

/** 올린 사진의 시점·장소·메모 고치기 */
export function PhotoEditSheet({
  projectId,
  processName,
  photo,
  choices,
  onOpenChange,
}: {
  projectId: string;
  processName: string;
  photo: PhotoMeta | null;
  choices: string[];
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ResponsiveSheet
      open={photo !== null}
      onOpenChange={onOpenChange}
      title="사진 정보 고치기"
      description={photo ? uploadedLine(photo) : undefined}
    >
      {photo && (
        <EditForm
          key={photo.id}
          projectId={projectId}
          processName={processName}
          photo={photo}
          choices={choices}
          onDone={() => onOpenChange(false)}
        />
      )}
    </ResponsiveSheet>
  );
}

function EditForm({
  projectId,
  processName,
  photo,
  choices,
  onDone,
}: {
  projectId: string;
  processName: string;
  photo: PhotoMeta;
  choices: string[];
  onDone: () => void;
}) {
  const { client, code } = useAccess();
  const queryClient = useQueryClient();
  const log = useChangeLog();
  const [phase, setPhase] = useState(photo.phase);
  const [place, setPlace] = useState(photo.place);
  const [memo, setMemo] = useState(photo.memo ?? '');
  const next = { phase, place: place.trim(), memo: memo.trim() || null };

  const save = useMutation({
    mutationFn: async () => {
      await updatePhoto(client, photo.id, next);
      await log(projectId, photoEdited(processName, photo, next));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(code) });
      notify('사진 정보를 고쳤어요');
      onDone();
    },
    onError: () => notifyError('저장하지 못했어요'),
  });

  return (
    <div className="space-y-5 pb-2">
      <PhaseField value={phase} onChange={setPhase} />
      <PlaceField value={place} onChange={setPlace} choices={choices} />
      <div>
        <label htmlFor="photo-edit-memo" className="mb-1.5 block text-[15px] font-semibold">
          메모
        </label>
        <Textarea
          id="photo-edit-memo"
          rows={3}
          maxLength={PHOTO_MEMO_MAX}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
      </div>
      <Button disabled={next.place === ''} loading={save.isPending} onClick={() => save.mutate()}>
        저장하기
      </Button>
    </div>
  );
}
