// 첨부파일 준비: 사진은 긴 변 2000px·JPEG로 줄이고, 목록용 썸네일(360px)을 만든다.
// PDF는 그대로 두고 첫 쪽으로 썸네일을 만든다. 결과는 DB에 넣을 base64.
import type { QuoteFileMime } from '@/types/database';

export const MAX_FILES = 10;
/** 파일별 메모 최대 글자 수(DB 제약과 같음) */
export const MEMO_MAX = 200;
/** 줄인 뒤 한 파일 최대 크기(DB 제약과 같음) */
export const MAX_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 2000;
const THUMB_EDGE = 360;
const JPEG_QUALITY = 0.82;

export const ACCEPT = 'image/*,application/pdf';

export type PreparedFile = {
  name: string;
  mime: QuoteFileMime;
  size: number;
  width: number | null;
  height: number | null;
  pages: number | null;
  data: string;
  thumb: string | null;
  /** 원래 파일 크기(줄인 정도 안내용) */
  originalSize: number;
};

export class FileRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FileRejectedError';
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export function dataUrl(mime: string, b64: string) {
  return `data:${mime};base64,${b64}`;
}

/** 1.2MB, 340KB 형식 */
export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(n / 1024))}KB`;
}

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(f.name);

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // 일부 브라우저는 옵션을 모르거나 형식을 못 읽는다 → <img>로 다시 시도
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sizeOf(src: ImageBitmap | HTMLImageElement) {
  return 'naturalWidth' in src
    ? { w: src.naturalWidth, h: src.naturalHeight }
    : { w: src.width, h: src.height };
}

function drawScaled(src: CanvasImageSource, w: number, h: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  // 투명 PNG를 JPEG로 바꿀 때 검게 나오지 않도록 흰 바탕
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function canvasToBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new FileRejectedError('사진을 줄이지 못했어요');
  return new Uint8Array(await blob.arrayBuffer());
}

async function prepareImage(file: File): Promise<PreparedFile> {
  let src: ImageBitmap | HTMLImageElement;
  try {
    src = await loadBitmap(file);
  } catch {
    throw new FileRejectedError(`${file.name}: 이 형식은 열 수 없어요(JPG·PNG·PDF로 올려 주세요)`);
  }
  const { w, h } = sizeOf(src);
  const full = drawScaled(src, w, h, MAX_EDGE);
  let bytes = await canvasToBytes(full, JPEG_QUALITY);
  if (bytes.length > MAX_BYTES) bytes = await canvasToBytes(full, 0.6);
  if (bytes.length > MAX_BYTES) throw new FileRejectedError(`${file.name}: 줄여도 4MB가 넘어요`);
  const thumb = await canvasToBytes(drawScaled(full, full.width, full.height, THUMB_EDGE), 0.7);
  if ('close' in src) src.close();
  return {
    name: file.name.replace(/\.(heic|heif|png|webp|gif)$/i, '.jpg').slice(-120) || '사진.jpg',
    mime: 'image/jpeg',
    size: bytes.length,
    width: full.width,
    height: full.height,
    pages: null,
    data: bytesToBase64(bytes),
    thumb: bytesToBase64(thumb),
    originalSize: file.size,
  };
}

async function preparePdf(file: File): Promise<PreparedFile> {
  if (file.size > MAX_BYTES) throw new FileRejectedError(`${file.name}: PDF는 4MB까지 올릴 수 있어요`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let pages: number | null;
  let thumb: string | null;
  try {
    const { openPdf, renderPdfPage } = await import('@/features/files/pdf');
    const { doc, close } = await openPdf(bytes);
    pages = doc.numPages;
    const canvas = document.createElement('canvas');
    await renderPdfPage(doc, 1, canvas, THUMB_EDGE, 1);
    thumb = bytesToBase64(
      await canvasToBytes(drawScaled(canvas, canvas.width, canvas.height, THUMB_EDGE), 0.7),
    );
    await close();
  } catch {
    throw new FileRejectedError(`${file.name}: PDF를 열 수 없어요(암호가 걸렸거나 손상된 파일)`);
  }
  return {
    name: file.name.slice(-120),
    mime: 'application/pdf',
    size: bytes.length,
    width: null,
    height: null,
    pages,
    data: bytesToBase64(bytes),
    thumb,
    originalSize: file.size,
  };
}

/** 사진·PDF 한 개를 올릴 수 있는 형태로 */
export async function prepareFile(file: File): Promise<PreparedFile> {
  if (isPdf(file)) return preparePdf(file);
  if (isImage(file)) return prepareImage(file);
  throw new FileRejectedError(`${file.name}: 사진이나 PDF만 올릴 수 있어요`);
}
