'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { t, type Language } from '../lib/i18n';
import { inspectPhoto, type PhotoIssue, type PhotoSize } from '../lib/photo-mask';
import { Icon } from './Icon';

function ImageViewer({ children, language }: { children: ReactNode; language: Language }) {
  const [large, setLarge] = useState(false);
  return (
    <>
      <button className="text-button" aria-pressed={large} onClick={() => setLarge(!large)}>
        <Icon name={large ? 'minus' : 'search'} size={18} />
        {large ? t(language, 'Fit image', 'पूरी तस्वीर') : t(language, 'Enlarge image', 'तस्वीर बड़ी करें')}
      </button>
      {large && (
        <p className="help">
          {t(
            language,
            'Scroll or use arrow keys on the image to inspect each area.',
            'हर हिस्सा देखने के लिए तस्वीर पर स्क्रॉल करें या तीर के बटन दबाएँ।',
          )}
        </p>
      )}
      <div
        className="zoom-reader"
        data-large={large || undefined}
        tabIndex={large ? 0 : undefined}
        role="region"
        aria-label={t(language, 'Original image', 'मूल तस्वीर')}
      >
        {children}
      </div>
    </>
  );
}

type Preview = { file: File; result: PhotoIssue | (PhotoSize & { url: string }) };

/** Only a mounted preview owns a blob URL. Never send a local image to an optimizer. */
export function LocalImage({
  file,
  language,
  className,
}: {
  file: File;
  language: Language;
  className: 'file-thumb' | 'source-large' | 'source-preview';
}) {
  const [preview, setPreview] = useState<Preview>();
  useEffect(() => {
    let current = true;
    let url: string | undefined;
    void inspectPhoto(file)
      .then((info) => {
        if (!current) return;
        if (typeof info === 'string') {
          setPreview({ file, result: info });
          return;
        }
        url = URL.createObjectURL(file);
        setPreview({ file, result: { ...info, url } });
      })
      .catch(() => {
        if (current) setPreview({ file, result: 'unreadable' });
      });
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);
  const result = preview?.file === file ? preview.result : undefined;
  if (!result) return <span aria-busy="true" className={className} />;
  if (typeof result === 'string') {
    const message =
      result === 'dimensions'
        ? t(
            language,
            'Image exceeds the preview limit of 16 megapixels or 8,192 pixels per side. Check the original or use a smaller copy.',
            'तस्वीर 16 मेगापिक्सेल या एक तरफ़ से 8,192 पिक्सेल की सीमा से बड़ी है। मूल तस्वीर जाँचें या छोटी प्रति चुनें।',
          )
        : t(
            language,
            'Cannot display this image. Check your original or choose another file.',
            'तस्वीर नहीं खुल पाई। मूल तस्वीर जाँचें या दूसरी फ़ाइल चुनें।',
          );
    if (className === 'file-thumb')
      return (
        <span
          className="preview-error"
          role="img"
          title={message}
          aria-label={t(language, 'Image preview unavailable', 'तस्वीर की झलक उपलब्ध नहीं है')}
        >
          —
        </span>
      );
    return <span className="preview-error">{message}</span>;
  }
  const image = (
    // eslint-disable-next-line @next/next/no-img-element -- local file with no server URL
    <img
      src={result.url}
      width={result.width}
      height={result.height}
      alt={t(language, 'Selected file preview', 'चुनी गई फ़ाइल की झलक')}
      onError={() =>
        setPreview((current) => (current?.result === result ? { file, result: 'unreadable' } : current))
      }
      className={className}
      decoding="async"
    />
  );
  return className === 'source-large' ? (
    <ImageViewer key={result.url} language={language}>
      {image}
    </ImageViewer>
  ) : (
    image
  );
}
