// 0003: 견적 첨부파일 · 계약업체 정보 · 공정 진행 상태 · 공휴일 자동 반영
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_CODE_KEY } from '@/features/access/storage';
import { vectorProject } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';

// 사진 줄이기는 캔버스가 필요해 jsdom에서는 결과만 흉내 낸다
vi.mock('@/features/files/prepare', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/features/files/prepare')>();
  return {
    ...real,
    prepareFile: vi.fn(async (file: File) => ({
      name: file.name.replace(/\.png$/, '.jpg'),
      mime: 'image/jpeg' as const,
      size: 300_000,
      width: 2000,
      height: 1500,
      pages: null,
      data: 'QUJD',
      thumb: 'VEhVTUI=',
      originalSize: 4_200_000,
    })),
  };
});

beforeEach(() => window.localStorage.setItem(ACTIVE_CODE_KEY, 'NP23UUWZ'));
afterEach(() => window.localStorage.clear());

const FILE_META = {
  id: 'f-1',
  name: '도배 견적서.jpg',
  mime: 'image/jpeg' as const,
  size: 320_000,
  width: 1600,
  height: 1200,
  pages: null,
  memo: '거실 실측 기준',
  created_by: '엄마',
  created_at: '2026-12-10T00:00:00.000Z',
};

function projectWithFile() {
  const p = vectorProject();
  p.project_processes.find((x) => x.key === 'wallpaper')!.quotes[0].quote_files = [FILE_META];
  return p;
}

describe('견적 첨부파일', () => {
  it('보기 시트에 썸네일 → 누르면 화면 안 뷰어로 원본을 연다', async () => {
    const user = userEvent.setup();
    renderApp('/process/proc-wallpaper', {
      project: projectWithFile(),
      fileRows: [{ id: 'f-1', thumb: 'VEhVTUI=', data: 'T1JJR0lOQUw=' }],
    });
    const card = await screen.findByRole('article', { name: '한빛도배 견적' });
    expect(within(card).getByText('첨부파일 1개')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: '한빛도배 견적 보기' }));
    const sheet = await screen.findByRole('dialog', { name: '한빛도배 견적' });
    expect(within(sheet).getByRole('heading', { name: '첨부파일 1개' })).toBeInTheDocument();
    expect(within(sheet).getByText('거실 실측 기준')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: '도배 견적서.jpg 열기' }));
    const viewer = await screen.findByRole('dialog', { name: '도배 견적서.jpg' });
    const img = await within(viewer).findByRole('img', { name: '도배 견적서.jpg' });
    expect(img).toHaveAttribute('src', 'data:image/jpeg;base64,T1JJR0lOQUw=');
    expect(within(viewer).getByText(/1 \/ 1 · 313KB/)).toBeInTheDocument();
    expect(within(viewer).getByText('거실 실측 기준')).toBeInTheDocument();
  });

  it('수정 화면: 새 파일 추가·파일별 메모, 저장하면 올리고 메모 수정을 반영한다', async () => {
    const user = userEvent.setup();
    const project = projectWithFile();
    const quote = project.project_processes.find((x) => x.key === 'wallpaper')!.quotes[0];
    const writes = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: quote.id, error: null });
    const { container } = renderApp(`/process/proc-wallpaper/quotes/${quote.id}`, {
      project,
      rpc,
      writes,
      fileRows: [{ id: 'f-1', thumb: 'VEhVTUI=', data: 'QQ==' }],
    });
    expect(await screen.findByRole('heading', { name: /첨부파일/ })).toHaveTextContent('1/10');
    const input = container.ownerDocument.querySelector('input[type=file]') as HTMLInputElement;
    await user.upload(input, new File(['x'], '스크린샷.png', { type: 'image/png' }));
    expect(await screen.findByText(/4\.0MB → 293KB로 줄였어요/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /첨부파일/ })).toHaveTextContent('2/10');
    const savedMemo = screen.getByRole('textbox', { name: '도배 견적서.jpg 메모' });
    expect(savedMemo).toHaveValue('거실 실측 기준');
    await user.clear(savedMemo);
    await user.type(savedMemo, '거실·안방 실측');
    await user.type(screen.getByRole('textbox', { name: '스크린샷.jpg 메모' }), '2차 견적');

    await user.click(screen.getByRole('button', { name: '저장하기' }));
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith(
        'quote_files',
        'insert',
        expect.objectContaining({
          quote_id: quote.id,
          name: '스크린샷.jpg',
          data: 'QUJD',
          memo: '2차 견적',
          created_by: '테스터',
        }),
      ),
    );
    expect(writes).toHaveBeenCalledWith('quote_files', 'update', { memo: '거실·안방 실측' });
    expect(writes).toHaveBeenCalledWith(
      'change_logs',
      'insert',
      expect.arrayContaining([
        expect.objectContaining({ field: '첨부파일', action: '등록', new_value: '스크린샷.jpg (2차 견적)' }),
        expect.objectContaining({
          field: '첨부파일 메모 · 도배 견적서.jpg',
          old_value: '거실 실측 기준',
          new_value: '거실·안방 실측',
        }),
      ]),
    );
  });
});

it('수정 화면: 저장된 파일 삭제는 저장할 때 반영하고 이력에 남긴다', async () => {
  const user = userEvent.setup();
  const project = projectWithFile();
  const quote = project.project_processes.find((x) => x.key === 'wallpaper')!.quotes[0];
  const writes = vi.fn();
  renderApp(`/process/proc-wallpaper/quotes/${quote.id}`, {
    project,
    rpc: vi.fn().mockResolvedValue({ data: quote.id, error: null }),
    writes,
    fileRows: [{ id: 'f-1', thumb: null, data: 'QQ==' }],
  });
  await user.click(await screen.findByRole('button', { name: '도배 견적서.jpg 삭제' }));
  expect(screen.getByRole('heading', { name: /첨부파일/ })).toHaveTextContent('0/10');
  await user.click(screen.getByRole('button', { name: '저장하기' }));
  await waitFor(() => expect(writes).toHaveBeenCalledWith('quote_files', 'in', 'id', ['f-1']));
  expect(writes).toHaveBeenCalledWith(
    'change_logs',
    'insert',
    expect.arrayContaining([
      expect.objectContaining({ field: '첨부파일', action: '삭제', old_value: '도배 견적서.jpg' }),
    ]),
  );
});

describe('계약업체 정보 보기', () => {
  it('메뉴 → 공정별 선택 업체 목록(업체·시공자·연락처·금액) → 누르면 견적 상세', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', { project: vectorProject() });
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '계약업체 정보 보기' }));
    const dialog = await screen.findByRole('dialog', { name: '계약업체 정보' });
    const rows = within(within(dialog).getByRole('list', { name: '계약업체 목록' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('철거');
    expect(rows[0]).toHaveTextContent('튼튼철거');
    expect(rows[0]).toHaveTextContent('김철수');
    expect(within(rows[0]).getByRole('link', { name: /튼튼철거에 전화 010-1234-5678/ })).toHaveAttribute(
      'href',
      'tel:01012345678',
    );
    expect(rows[0]).toHaveTextContent('1,800,000원');
    expect(rows[1]).toHaveTextContent('한빛도배');
    expect(rows[1]).toHaveTextContent('3,300,000원');
    expect(dialog).toHaveTextContent('계약 2곳 합계');
    expect(dialog).toHaveTextContent('5,100,000원');
    expect(dialog).toHaveTextContent('업체를 고르지 않은 공정 2개는 빠져 있어요');

    await user.click(within(rows[1]).getByRole('button', { name: '도배 한빛도배 견적 상세' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/process/proc-wallpaper'));
    expect(await screen.findByRole('dialog', { name: '한빛도배 견적' })).toBeInTheDocument();
  });
});

describe('공정 진행 상태', () => {
  it('공정 상세에서 바꾸면 저장·이력, 메인 카드에 공사 중 표시', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/process/proc-wallpaper', { project: vectorProject(), writes });
    const group = await screen.findByRole('radiogroup', { name: '공사 진행 상태' });
    await user.click(within(group).getByRole('radio', { name: '진행 중' }));
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith('project_processes', 'update', { status: 'in_progress' }),
    );
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith('change_logs', 'insert', [
        expect.objectContaining({
          menu: '공정 진행',
          target: '도배',
          old_value: '예정',
          new_value: '진행 중',
        }),
      ]),
    );
  });

  it('메인: 공사 중·완료 태그와 요약의 공사 진행', async () => {
    const p = vectorProject();
    p.project_processes[0].status = 'done';
    p.project_processes[2].status = 'in_progress';
    renderApp('/', { project: p });
    expect(await screen.findByText('공사 완료')).toBeInTheDocument();
    expect(screen.getByText('공사 중')).toBeInTheDocument();
    expect(screen.getByText(/완료 1 \/ 4/)).toBeInTheDocument();
  });

  it('보기 전용이면 바꾸는 버튼 대신 태그만', async () => {
    window.localStorage.setItem('iq.roles', JSON.stringify({ NP23UUWZ: 'view' }));
    const p = vectorProject();
    p.project_processes.find((x) => x.key === 'wallpaper')!.status = 'done';
    renderApp('/process/proc-wallpaper', { project: p, nickname: null });
    expect(await screen.findByText('공사 완료')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: '공사 진행 상태' })).not.toBeInTheDocument();
  });
});

describe('공휴일 자동 반영', () => {
  it('기본 정보 보기에 표시되고, 작업 불가일 시트에서 켜면 저장값에 들어간다', async () => {
    const user = userEvent.setup();
    const writes = vi.fn();
    renderApp('/settings', {
      project: vectorProject(),
      writes,
      rpc: vi.fn().mockResolvedValue({ data: 1, error: null }),
    });
    await user.click(await screen.findByRole('button', { name: /작업 불가일/ }));
    const sheet = await screen.findByRole('dialog', { name: '작업 불가일' });
    const box = within(sheet).getByRole('checkbox', { name: /공휴일 자동 반영/ });
    expect(box).not.toBeChecked();
    await user.click(box);
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    await waitFor(() =>
      expect(writes).toHaveBeenCalledWith(
        'projects',
        'update',
        expect.objectContaining({ public_holidays: true }),
      ),
    );
  });
});
