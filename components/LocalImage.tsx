'use client';

import { useEffect, useRef } from 'react';
import { t, type Language } from '../lib/i18n';

/** Only a mounted preview owns a blob URL. Never hand a local image to a remote optimizer. */
export function LocalImage({
  file,
  language,
  className,
}: {
  file: File;
  language: Language;
  className: string;
}) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = image.current;
    if (!element) return;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => {
      element.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local file with no server URL
    <img
      ref={image}
      className={className}
      decoding="async"
      alt={t(language, 'Selected file preview', 'चुनी गई फ़ाइल की झलक')}
    />
  );
}
