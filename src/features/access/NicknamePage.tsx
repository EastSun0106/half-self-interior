import { useState, type FormEvent } from 'react';
import { UserRound } from 'lucide-react';
import { useNavigate } from 'react-router';

import { Card } from '@/components/app/Card';
import { Field } from '@/components/app/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NICKNAME_MAX, NicknameTakenError, nicknameError, registerNickname } from '@/features/access/api';
import { useAccess } from '@/features/access/accessContext';
import { useProject } from '@/features/project/useProject';
import { notifyError } from '@/lib/toast';

/**
 * 닉네임 정하기: 수정 코드로 들어왔는데 이 기기에 닉네임이 없으면 먼저 받는다.
 * 견적서 안에서 중복 불가(대소문자 무시), 수정이력의 수정자로 남는다.
 */
export function NicknamePage() {
  const navigate = useNavigate();
  const { client, setNickname } = useAccess();
  const { data: project } = useProject();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const invalid = nicknameError(value);
    if (invalid) return setError(invalid);
    if (!project) return;
    setSaving(true);
    try {
      await registerNickname(client, project.id, value);
      setNickname(value.trim());
    } catch (err) {
      if (err instanceof NicknameTakenError) setError(err.message);
      else notifyError('저장하지 못했어요');
    } finally {
      setSaving(false);
    }
  };

  const title = project?.apartment_name
    ? `${project.apartment_name} · ${project.area_pyeong}평`
    : project
      ? `우리집 · ${project.area_pyeong}평`
      : '견적서';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-accent text-primary">
          <UserRound className="size-7" aria-hidden />
        </span>
        <h1 className="text-[22px] font-bold">닉네임을 정해 주세요</h1>
        <p className="text-[14px] text-muted-foreground">
          {title}에서 쓸 이름이에요. 누가 무엇을 바꿨는지 수정이력에 이 이름으로 남아요.
        </p>
      </div>
      <Card>
        <form onSubmit={(e) => void onSubmit(e)} noValidate>
          <Field
            label="닉네임"
            required
            error={error ?? undefined}
            help={`${NICKNAME_MAX}자 이내, 이 견적서 안에서 겹치지 않게`}
          >
            {(c) => (
              <Input
                {...c}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError(null);
                }}
                maxLength={NICKNAME_MAX}
                autoComplete="nickname"
                autoFocus
                placeholder="예: 엄마, 동일"
              />
            )}
          </Field>
          <Button type="submit" className="mt-4" loading={saving} disabled={!project}>
            시작하기
          </Button>
        </form>
      </Card>
      <Button variant="text" className="mt-3 self-center" onClick={() => navigate('/start')}>
        다른 견적서로
      </Button>
    </main>
  );
}
