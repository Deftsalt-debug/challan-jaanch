import { validatedExtraction } from './extraction/provider.ts';
import { buildManualCase, type ManualCaseInput, type ManualCaseKind } from './cases.ts';
import {
  selectedUploads,
  roleName,
  verifiedFile,
  type UploadedFiles,
  type FileHashes,
  type TransmissionState,
} from './uploads.ts';
import { bi, type Bilingual } from './i18n.ts';

const localNotice = bi(
  'Local entry. Check each value against the original. No files were sent.',
  'स्थानीय जाँच। हर मान मूल रिकॉर्ड से मिलाएँ। कोई फ़ाइल नहीं भेजी गई।',
);
const noService = bi(
  'Document reading is unavailable. No selected files left this browser. Enter the values yourself.',
  'दस्तावेज़ पढ़ने की सेवा उपलब्ध नहीं है। कोई फ़ाइल ब्राउज़र से बाहर नहीं गई। मान ख़ुद भरें।',
);
const declined = bi(
  'The app received the files but did not forward them to OpenAI. Continue by hand.',
  'ऐप को फ़ाइलें मिलीं लेकिन उन्हें OpenAI को नहीं भेजा गया। मान ख़ुद भरें।',
);
const uncertain = bi(
  'Sending started, but extraction could not be confirmed. Files may have reached OpenAI. Enter the values yourself.',
  'भेजना शुरू हुआ लेकिन नतीजे की पुष्टि नहीं हुई। फ़ाइलें OpenAI तक पहुँची हो सकती हैं। मान ख़ुद भरें।',
);
const extracted = bi(
  'OpenAI read the files. Check every value against the source. Provider retention rules apply.',
  'OpenAI ने फ़ाइलें पढ़ीं। हर मान मूल रिकॉर्ड से मिलाएँ। सेवा की डेटा रखने की नीति लागू होती है।',
);

async function fileHash(file: File) {
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fileToDataUrl(file: File, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const reader = new FileReader();
    const stop = () => reader.abort();
    signal.addEventListener('abort', stop, { once: true });
    reader.onloadend = () => signal.removeEventListener('abort', stop);
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('File could not be read'));
    reader.onabort = () => reject(signal.reason);
    reader.readAsDataURL(file);
  });
}

export interface PreparedCase {
  caseFile: ReturnType<typeof buildManualCase>;
  hashes: FileHashes;
  transmission: TransmissionState;
  notice: Bilingual;
}

interface Options {
  files: UploadedFiles;
  kind: ManualCaseKind;
  mode: 'local' | 'ai';
  consent: boolean;
  signal: AbortSignal;
}

/** Reading a file, contacting the local route and contacting a provider are separate events. */
export async function prepareCase({ files, kind, mode, consent, signal }: Options): Promise<PreparedCase> {
  const selected = selectedUploads(files);
  const hashes: FileHashes = {};
  const finish = (notice: Bilingual, transmission: TransmissionState = 'none', input: ManualCaseInput = {}) => {
    signal.throwIfAborted();
    return {
      caseFile: buildManualCase(
        kind,
        input,
        selected.map(([, file]) => file.name),
        transmission === 'openai_completed' ? 'ai' : 'manual',
      ),
      notice,
      transmission,
      hashes,
    };
  };

  signal.throwIfAborted();
  for (const [key, file] of selected) {
    if (!(await verifiedFile(file))) throw new Error('Unsupported file');
    signal.throwIfAborted();
    try {
      hashes[key] = await fileHash(file);
    } catch {
      /* A missing digest is explicit in the export. */
    }
  }
  if (mode === 'local') return finish(localNotice);
  if (!consent || kind !== 'wrong-vehicle' || !files.challan || !files.vehicle) {
    throw new Error('Consent and both source documents are required');
  }

  let attempted = false;
  try {
    signal.throwIfAborted();
    const capability = await fetch('/api/analyze', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    });
    if (!capability.ok || ((await capability.json()) as {configured?:unknown} | null)?.configured !== true) return finish(noService);
    const documents = await Promise.all(
      selected.map(async ([role, file]) => ({
        name: roleName(role, file.type),
        type: file.type,
        data: await fileToDataUrl(file, signal),
      })),
    );
    const body = JSON.stringify({ consent: true, documents });
    signal.throwIfAborted();
    const transfer = fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
    });
    attempted = true;
    const response = await transfer;
    const result = (await response.json()) as { extraction?: unknown; upstreamAttempted?: boolean } | null;
    const values = validatedExtraction(result?.extraction);
    if (response.ok && values) return finish(extracted, 'openai_completed', values);
    return result?.upstreamAttempted === false
      ? finish(declined, 'application_route_only')
      : finish(uncertain, 'openai_attempted_unconfirmed');
  } catch {
    return attempted ? finish(uncertain, 'openai_attempted_unconfirmed') : finish(noService);
  }
}
