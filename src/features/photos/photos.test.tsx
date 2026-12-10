// 0004: 공정별 시공 사진(공사 전·중·후 + 장소 + 메모 + 올린 날짜)
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY, ROLES_KEY } from '@/features/access/storage';
import type { PhotoMeta } from '@/features/photos/api';
import { vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

// 사진 줄이기는 캔버스가 필요해 jsdom에서는 결과만 흉내 낸다
vi.mock('@/features/files/prepare', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/features/files/prepare')>();
  return {
    ...real,
    prepareFile: vi.fn(async (file: File) => ({
      name: file.name,
      mime: 'image/jpeg' as const,
      size: 200_000,
      width: 1500,
      height: 2000,
      pages: null,
      data: 'UEhPVE8=',
      thumb: 'VEhVTUI=',
      originalSize: 5_000_000,
    })),
  };
});

beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
afterEach(() => window.localStorage.clear());

const photo = (
  id: string,
  phase: PhotoMeta['phase'],
  place: string,
  created_at: string,
  memo: string | null,
) => ({
  id,
  process_id: 'proc-wallpaper',
  phase,
  place,
  memo,
  mime: 'image/jpeg' as const,
  size: 200_000,
  width: 1500,
  height: 2000,
  created_by: '엄마',
  created_at,
});

function projectWithPhotos() {
  const p = vectorProject();
  p.project_processes.find((x) => x.key === 'wallpaper')!.process_photos = [
    photo('ph-1', 'before', '거실', '2026-12-14T03:00:00.000Z', '북쪽 벽 곰팡이'),
    photo('ph-2', 'after', '거실', '2026-12-18T05:00:00.000Z', '실크벽지 그레이지'),
    photo('ph-3', 'before', '안방', '2026-12-15T03:00:00.000Z', null),
  ];
  return p;
}

const photoRows = [
  { id: 'ph-1', thumb: 'QkVGT1JF', data: 'QkVGT1JFLUZVTEw=' },
  { id: 'ph-2', thumb: 'QUZURVI=', data: 'QUZURVItRlVMTA==' },
  { id: 'ph-3', thumb: null, data: 'QU5CQU5H' },
];

describe('공정 상세 시공 사진', () => {
  it('장소별 전후 짝 카드에 메모와 올린 날짜·사람을 보여주고, 누르면 전후 비교 뷰어가 열린다', async () => {
    const user = userEvent.setup();
    renderApp('/process/proc-wallpaper', { project: projectWithPhotos(), photoRows });
    const section = await screen.findByRole('region', { name: '시공 사진' });
    expect(within(section).getByText('공사 전 2장 · 공사 후 1장 · 전후 짝 1쌍')).toBeInTheDocument();
    const list = within(section).getByRole('list', { name: '장소별 전후 사진' });
    expect(within(list).getByRole('heading', { name: '거실' })).toBeInTheDocument();
    expect(within(list).getByText('북쪽 벽 곰팡이')).toBeInTheDocument();
    expect(within(list).getAllByText(/올림 · 엄마$/)).toHaveLength(3);
    // 안방은 공사 후가 없어 추가 칸
    expect(within(list).getByRole('button', { name: '공사 후 사진 추가' })).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: /^거실 공사 전 사진/ }));
    const viewer = await screen.findByRole('dialog', { name: '거실 · 도배 전후 비교' });
    expect(await within(viewer).findByRole('img', { name: '거실 공사 전' })).toHaveAttribute(
      'src',
      'data:image/jpeg;base64,QkVGT1JFLUZVTEw=',
    );
    expect(within(viewer).getByRole('img', { name: '거실 공사 후' })).toBeInTheDocument();
    const slider = within(viewer).getByRole('slider', { name: /비교 위치/ });
    expect(slider).toHaveValue('50');
    expect(within(viewer).getByText('실크벽지 그레이지')).toBeInTheDocument();
    expect(within(viewer).getAllByText(/올림 · 엄마/)).toHaveLength(2);
  });

  it('모든 사진: 올린 날짜별로 묶고, 사진 뷰어에서 정보를 고치거나 삭제한다', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/process/proc-wallpaper', { project: projectWithPhotos(), photoRows, writes });
    const section = await screen.findByRole('region', { name: '시공 사진' });
    await user.click(within(section).getByRole('radio', { name: '모든 사진' }));
    expect(within(section).getAllByRole('region', { name: /올린 사진$/ })).toHaveLength(3);

    await user.click(within(section).getByRole('button', { name: /^안방 공사 전 사진/ }));
    const viewer = await screen.findByRole('dialog', { name: '도배 · 안방' });
    expect(within(viewer).getByText(/^2 \/ 3 · .+ 올림 · 엄마$/)).toBeInTheDocument();
    expect(within(viewer).getByText('메모 없음')).toBeInTheDocument();

    await user.click(within(viewer).getByRole('button', { name: '사진 정보 고치기' }));
    const sheet = await screen.findByRole('dialog', { name: '사진 정보 고치기' });
    await user.click(within(sheet).getByRole('radio', { name: '공사 중' }));
    await user.type(within(sheet).getByRole('textbox', { name: '메모' }), '붙박이장 뒤 벽 들뜸');
    await user.click(within(sheet).getByRole('button', { name: '저장하기' }));
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith('process_photos', 'update', {
        phase: 'during',
        place: '안방',
        memo: '붙박이장 뒤 벽 들뜸',
      }),
    );
    expect(writes).toHaveBeenCalledWith(
      'change_logs',
      'insert',
      expect.arrayContaining([
        expect.objectContaining({
          menu: '시공 사진',
          target: '도배 · 안방',
          field: '시점',
          new_value: '공사 중',
        }),
      ]),
    );

    await user.click(within(viewer).getByRole('button', { name: '사진 삭제' }));
    const confirm = await screen.findByRole('alertdialog', { name: '이 사진을 삭제할까요?' });
    await user.click(within(confirm).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(writes).toHaveBeenCalledWith('process_photos', 'delete'));
    expect(writes).toHaveBeenCalledWith('process_photos', 'eq', 'id', 'ph-3');
  });

  it('사진 올리기: 공사 후 + 장소를 고르면 같은 장소 공사 전과 짝지어진다고 알려 주고, 메모와 함께 저장한다', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/process/proc-wallpaper', { project: projectWithPhotos(), photoRows, writes });
    const section = await screen.findByRole('region', { name: '시공 사진' });
    await user.click(within(section).getByRole('button', { name: '사진 추가' }));
    const sheet = await screen.findByRole('dialog', { name: '시공 사진 추가' });
    expect(within(sheet).getByRole('button', { name: '사진을 골라 주세요' })).toBeDisabled();

    const input = sheet.ownerDocument.querySelector('input[type=file][accept="image/*"]') as HTMLInputElement;
    await user.upload(input, new File(['x'], '거실.jpg', { type: 'image/jpeg' }));
    expect(await within(sheet).findByText(/1장 · 4\.8MB → 195KB로 줄였어요/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole('radio', { name: '공사 후' }));
    await user.click(within(sheet).getByRole('button', { name: '거실' }));
    expect(within(sheet).getByText(/거실 공사 전 사진\(.+\)과 짝지어/)).toBeInTheDocument();
    await user.type(within(sheet).getByRole('textbox', { name: /메모/ }), '몰딩 화이트');
    await user.click(within(sheet).getByRole('button', { name: '공사 후 사진 1장 저장' }));

    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith(
        'process_photos',
        'insert',
        expect.objectContaining({
          process_id: 'proc-wallpaper',
          phase: 'after',
          place: '거실',
          memo: '몰딩 화이트',
          data: 'UEhPVE8=',
          created_by: '테스터',
        }),
      ),
    );
    expect(writes).toHaveBeenCalledWith(
      'change_logs',
      'insert',
      expect.arrayContaining([
        expect.objectContaining({
          menu: '시공 사진',
          target: '도배 · 거실',
          new_value: '공사 후 1장 (몰딩 화이트)',
        }),
      ]),
    );
  });

  it('장소를 직접 입력할 수 있다', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/process/proc-demolition', { project: vectorProject(), writes });
    await user.click(await screen.findByRole('button', { name: '시공 사진 추가' }));
    const sheet = await screen.findByRole('dialog', { name: '시공 사진 추가' });
    const input = sheet.ownerDocument.querySelector('input[type=file][accept="image/*"]') as HTMLInputElement;
    await user.upload(input, new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    await within(sheet).findByText(/1장 ·/);
    expect(within(sheet).getByRole('button', { name: '장소를 골라 주세요' })).toBeDisabled();
    await user.click(within(sheet).getByRole('button', { name: '직접 입력' }));
    await user.type(within(sheet).getByRole('textbox', { name: '장소 직접 입력' }), '드레스룸');
    await user.click(within(sheet).getByRole('button', { name: '공사 전 사진 1장 저장' }));
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith(
        'process_photos',
        'insert',
        expect.objectContaining({ phase: 'before', place: '드레스룸', memo: null }),
      ),
    );
  });
});

describe('보기 전용 링크', () => {
  beforeEach(() => window.localStorage.setItem(ROLES_KEY, JSON.stringify({ NP23UUWZ: 'view' })));

  it('사진과 올린 날짜는 보이지만 추가·고치기·삭제는 없다', async () => {
    const user = userEvent.setup();
    renderApp('/process/proc-wallpaper', { project: projectWithPhotos(), photoRows, nickname: null });
    const section = await screen.findByRole('region', { name: '시공 사진' });
    expect(within(section).queryByRole('button', { name: /사진 추가/ })).not.toBeInTheDocument();
    expect(within(section).getByText('공사 후 사진 없음')).toBeInTheDocument();
    await user.click(within(section).getByRole('radio', { name: '모든 사진' }));
    await user.click(within(section).getByRole('button', { name: /^거실 공사 후 사진/ }));
    const viewer = await screen.findByRole('dialog', { name: '도배 · 거실' });
    expect(within(viewer).getByText(/올림 · 엄마$/)).toBeInTheDocument();
    expect(within(viewer).queryByRole('button', { name: '사진 삭제' })).not.toBeInTheDocument();
    expect(within(viewer).queryByRole('button', { name: '사진 정보 고치기' })).not.toBeInTheDocument();
  });
});

describe('현장 앨범', () => {
  it('메인 메뉴에서 열고, 모든 공정 사진을 날짜별로 보며 공정으로 거른다', async () => {
    const user = userEvent.setup();
    const project = projectWithPhotos();
    project.project_processes.find((x) => x.key === 'demolition')!.process_photos = [
      { ...photo('ph-9', 'during', '주방', '2026-12-09T03:00:00.000Z', null), process_id: 'proc-demolition' },
    ];
    const { router } = renderApp('/', { project, photoRows });
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '현장 앨범' }));
    expect(router.state.location.pathname).toBe('/album');
    expect(await screen.findByText('사진 4장 · 전후 짝 1쌍')).toBeInTheDocument();
    const filters = screen.getByRole('group', { name: '공정별로 보기' });
    expect(
      within(filters)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['전체 4', '철거 1', '도배 3']);
    expect(screen.getAllByText(/^(도배|철거) · /)).toHaveLength(4);

    await user.click(within(filters).getByRole('button', { name: '철거 1' }));
    expect(screen.getAllByText(/^(도배|철거) · /)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /^철거 주방 공사 중 사진/ }));
    const viewer = await screen.findByRole('dialog', { name: '철거 · 주방' });
    expect(within(viewer).getByText(/올림 · 엄마$/)).toBeInTheDocument();
  });

  it('사진이 없으면 안내한다', async () => {
    renderApp('/album', { project: vectorProject() });
    expect(await screen.findByText(/아직 올린 시공 사진이 없어요/)).toBeInTheDocument();
  });
});
