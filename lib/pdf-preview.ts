import { AnnotationMode, GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import type { PDFPageProxy } from 'pdfjs-dist';
import { MAX_FILE_BYTES } from './uploads';

// Vite copies the version-matched module to a fingerprinted, same-origin URL.
// There is no CDN fallback and the PDF itself is supplied as bytes only.
GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;

export function startPreview(data: Uint8Array) {
  if (!data.byteLength || data.byteLength > MAX_FILE_BYTES) throw new RangeError('Unsupported size');
  const task = getDocument({
    data,
    enableXfa: false,
    useWorkerFetch: false,
    disableWorkerRendering: true,
    useWasm: false,
    stopAtErrors: true,
    maxImageSize: 16_000_000,
    canvasMaxAreaInBytes: 16_000_000,
    verbosity: 0,
  });
  return task;
}

export function drawPage(page: PDFPageProxy, canvas: HTMLCanvasElement) {
  const { width, height } = page.getViewport({ scale: 1 });
  if (![width, height].every((n) => Number.isFinite(n) && n > 0)) throw new RangeError('Unsupported page');
  // Render one bounded raster. No interactive fields, scripting, clickable annotations or text extraction.
  const scale = Math.min(2_200 / Math.max(width, height), Math.sqrt(3_500_000 / (width * height)), 4);
  const viewport = page.getViewport({ scale });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  return page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE });
}
