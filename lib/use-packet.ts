'use client';

import { useEffect, useRef, useState } from 'react';
import { buildManifest, packetFor, type EvidenceSources, type PacketMode } from './packet';
import type { Review } from './workflow';
import { t, type Language } from './i18n';

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}

type Source = EvidenceSources & Review & { language: Language };

export function usePacket(source: Source) {
  const { language, caseFile } = source;
  const [packetMode, setMode] = useState<PacketMode>('redacted');
  const [attested, setApproval] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setError] = useState('');
  const generation = useRef(0);
  const request = { ...source, packetMode, attested };
  const stem =
    packetMode === 'redacted'
      ? 'challan-jaanch-redacted'
      : `challan-jaanch-${caseFile.id.toLowerCase()}-official`;

  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const setAttested = (allowed: boolean) => {
    generation.current++;
    setApproval(allowed);
    setExporting(false);
    setError('');
  };
  const setPacketMode = (mode: PacketMode) => {
    if (mode === packetMode) return;
    setAttested(false);
    setMode(mode);
  };
  const failed = () =>
    setError(
      t(
        language,
        'Could not create this file. Try the other format or copy the brief.',
        'यह फ़ाइल नहीं बन सकी। दूसरा प्रारूप आज़माएँ या सार कॉपी करें।',
      ),
    );

  const onDownload = async () => {
    if (!attested || exporting) return;
    const current = ++generation.current;
    setExporting(true);
    setError('');
    try {
      const packet = packetFor(request);
      const { makePdf } = await import('./evidence-pdf');
      if (current !== generation.current) return;
      const blob = await makePdf(packet);
      if (current === generation.current) saveBlob(blob, `${stem}-evidence-summary.pdf`);
    } catch {
      if (current === generation.current) failed();
    } finally {
      if (current === generation.current) setExporting(false);
    }
  };
  const onManifest = () => {
    if (!attested) return;
    setError('');
    try {
      const manifest = buildManifest(request);
      saveBlob(
        new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
        `${stem}-manifest.json`,
      );
    } catch {
      failed();
    }
  };
  return {
    packetMode,
    setPacketMode,
    attested,
    setAttested,
    exporting,
    exportError,
    onDownload,
    onManifest,
  };
}
