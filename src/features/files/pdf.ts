// pdf.js는 PDF를 열 때만 불러온다(첫 화면 용량에 넣지 않음)
import type { PDFDocumentProxy } from 'pdfjs-dist';

let loader: Promise<typeof import('pdfjs-dist')> | null = null;

async function pdfjs() {
  loader ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(
    ([lib, worker]) => {
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      return lib;
    },
  );
  return loader;
}

/** PDF 열기. 다 쓰면 close()로 워커까지 정리한다 */
export async function openPdf(
  bytes: Uint8Array,
): Promise<{ doc: PDFDocumentProxy; close: () => Promise<void> }> {
  const lib = await pdfjs();
  // pdf.js가 버퍼를 워커로 넘기므로 복사본을 준다
  const task = lib.getDocument({ data: bytes.slice() });
  return { doc: await task.promise, close: () => task.destroy() };
}

/** 한 쪽을 캔버스에 그린다. width는 CSS 픽셀 기준 표시 폭 */
export async function renderPdfPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  width: number,
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2),
) {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: (width / base.width) * pixelRatio });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${width}px`;
  canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`;
  canvas.style.height = 'auto';
  await page.render({ canvas, viewport }).promise;
}
