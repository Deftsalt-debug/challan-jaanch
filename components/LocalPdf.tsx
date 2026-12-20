'use client';

import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';
import { t, type Language } from '../lib/i18n';
import { Icon } from './Icon';

type Viewer = typeof import('../lib/pdf-preview');
type Source = { viewer: Viewer; document: PDFDocumentProxy };

type ChoosePage = (bitmap: ImageBitmap, number: number) => void;

function PageImage({
  source,
  number,
  language,
  zoom,
  onChoose,
}: {
  onChoose?: ChoosePage;
  source: Source;
  number: number;
  language: Language;
  zoom: boolean;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState(false);
  async function selectPage() {
    const canvas = surface.current;
    if (!canvas || !onChoose || copying || status !== 'ready') return;
    setCopying(true);
    setCopyError(false);
    try {
      const bitmap = await createImageBitmap(canvas);
      // A page turn, file change or close invalidates the earlier bitmap.
      if (canvas !== surface.current || !canvas.isConnected) bitmap.close();
      else onChoose(bitmap, number);
    } catch {
      if (canvas === surface.current) setCopyError(true);
    } finally {
      if (canvas === surface.current) setCopying(false);
    }
  }
  const [status, setStatus] = useState<'drawing' | 'ready' | 'failed'>('drawing');
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    let page: PDFPageProxy | undefined;
    let render: RenderTask | undefined;
    let live = true;
    const timeout = window.setTimeout(() => {
      if (!live) return;
      live = false;
      render?.cancel();
      setStatus('failed');
    }, 20000);
    async function paint(target: HTMLCanvasElement) {
      try {
        page = await source.document.getPage(number);
        if (!live) return;
        render = source.viewer.drawPage(page, target);
        await render.promise;
        if (live) setStatus('ready');
      } catch {
        if (live) setStatus('failed');
      } finally {
        window.clearTimeout(timeout);
        page?.cleanup();
      }
    }
    void paint(canvas);
    return () => {
      live = false;
      window.clearTimeout(timeout);
      render?.cancel();
      canvas.width = canvas.height = 0;
    };
  }, [source, number]);

  if (status === 'failed')
    return (
      <p role="alert" className="callout callout-warn">
        {t(
          language,
          'This page could not be displayed. Check the original in your PDF reader.',
          'यह पेज नहीं दिखाया जा सका। अपने PDF रीडर में मूल रिकॉर्ड देखें।',
        )}
      </p>
    );
  const name = t(language, 'PDF page ', 'PDF पेज ') + number;
  return (
    <>
      {status === 'drawing' && (
        <p role="status" className="help">
          {t(language, 'Drawing page…', 'पेज खुल रहा है…')}
        </p>
      )}
      <div
        className="zoom-reader pdf-reader"
        data-large={zoom || undefined}
        tabIndex={zoom ? 0 : undefined}
        role="region"
        aria-label={name}
        hidden={status !== 'ready'}
      >
        <canvas ref={surface} role="img" aria-label={name} />
      </div>
      {onChoose && status === 'ready' && (
        <>
          <button type="button" className="btn primary mb-3" disabled={copying} onClick={selectPage}>
            <Icon name="mask" size={19} />
            {t(language, 'Hide details on page ' + number, 'पेज ' + number + ' की जानकारी छिपाएँ')}
          </button>
          {copyError && (
            <p className="field-error" role="alert">
              {t(
                language,
                'Can’t copy this page. Try a screenshot instead.',
                'इस पेज की कॉपी नहीं बनी। इसका स्क्रीनशॉट आज़माएँ।',
              )}
            </p>
          )}
        </>
      )}
    </>
  );
}

/** Mounted only after an explicit click on a document in the source list. */
export function LocalPdf({
  file,
  language,
  onChoose,
}: {
  file: File;
  language: Language;
  onChoose?: ChoosePage;
}) {
  const [source, setSource] = useState<Source>();
  const [failed, setFailed] = useState(false);
  const [number, turn] = useState(1);
  const [zoom, enlarge] = useState(false);
  useEffect(() => {
    let task: PDFDocumentLoadingTask | undefined;
    let live = true;
    const cleanup = () => {
      live = false;
      if (task) {
        void task.destroy().catch(() => {});
        task = undefined;
      }
    };
    const timeout = window.setTimeout(() => {
      if (!live) return;
      cleanup();
      setFailed(true);
    }, 25000);
    async function load() {
      try {
        const [viewer, bytes] = await Promise.all([import('../lib/pdf-preview'), file.arrayBuffer()]);
        if (!live) return;
        task = viewer.startPreview(new Uint8Array(bytes));
        const document = await task.promise;
        if (!document.numPages) throw new Error('Empty PDF');
        if (live) setSource({ viewer, document });
      } catch {
        if (live) {
          setFailed(true);
          cleanup();
        }
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void load();
    return () => {
      window.clearTimeout(timeout);
      cleanup();
    };
  }, [file]);
  if (failed)
    return (
      <p className="callout callout-warn" role="alert">
        {t(
          language,
          'Preview unavailable. The PDF may be damaged, protected or unsupported. Compare the original in your own PDF reader.',
          'झलक नहीं खुली। PDF अधूरी, पासवर्ड से सुरक्षित या असमर्थित हो सकती है। अपने PDF रीडर में मूल रिकॉर्ड जाँचें।',
        )}
      </p>
    );
  if (!source)
    return (
      <p role="status" className="help">
        {t(language, 'Opening PDF on this device…', 'इसी डिवाइस पर PDF खुल रही है…')}
      </p>
    );
  const count = source.document.numPages;
  return (
    <>
      <div className="document-controls">
        <div>
          <button
            className="icon-button"
            disabled={number === 1}
            onClick={() => turn((n) => Math.max(1, n - 1))}
            aria-label={t(language, 'Previous page', 'पिछला पेज')}
          >
            <Icon name="prev" />
          </button>
          <span role="status">
            {t(language, 'Page ', 'पेज ')}
            {number} / {count}
          </span>
          <button
            className="icon-button"
            disabled={number === count}
            onClick={() => turn((n) => Math.min(count, n + 1))}
            aria-label={t(language, 'Next page', 'अगला पेज')}
          >
            <Icon name="next" />
          </button>
        </div>
        <button className="text-button" aria-pressed={zoom} onClick={() => enlarge(!zoom)}>
          <Icon name={zoom ? 'minus' : 'search'} size={18} />
          {zoom ? t(language, 'Fit page', 'पूरा पेज') : t(language, 'Enlarge page', 'पेज बड़ा करें')}
        </button>
      </div>
      <PageImage
        key={number}
        source={source}
        number={number}
        language={language}
        zoom={zoom}
        onChoose={onChoose}
      />
      <p className="help mb-2">
        {t(
          language,
          'Read-only image. Form fields, annotations and some graphics may be missing. Check your original before confirming.',
          'यह केवल देखने के लिए है। फ़ॉर्म, टिप्पणियाँ या कुछ चित्र गायब हो सकते हैं। पुष्टि से पहले मूल रिकॉर्ड जाँचें।',
        )}
      </p>
    </>
  );
}
