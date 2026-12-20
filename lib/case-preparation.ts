import { validatedExtraction } from './extraction/fields.ts';
import { readJson } from './extraction/json.ts';
import { buildManualCase } from './manual-case.ts';
import type { ManualCaseInput, ManualCaseKind } from './case-types.ts';
import {
  fitsExtractionLimit,
  selectedUploads,
  roleName,
  verifiedFile,
  type UploadedFiles,
  type FileHashes,
  type TransmissionState,
} from './uploads.ts';
import { bi, type Bilingual } from './i18n.ts';

const localNotice = bi(
  'No files were sent during this manual step. Check each value against the original.',
  'इस बार हाथ से भरते समय कोई फ़ाइल नहीं भेजी गई। हर मान मूल रिकॉर्ड से मिलाएँ।',
);
const noService = bi(
  'Document reading is unavailable. No selected files left this browser during this attempt. Enter the values yourself.',
  'दस्तावेज़ पढ़ने की सेवा उपलब्ध नहीं है। इस कोशिश में कोई फ़ाइल ब्राउज़र से बाहर नहीं गई। मान ख़ुद भरें।',
);
const overLimit = bi(
  'AI reading accepts up to 10 MB in total. No files were sent this time. Compare these files by hand or choose smaller copies.',
  'AI पढ़ने के लिए सभी फ़ाइलें मिलाकर 10 MB तक की हो सकती हैं। इस बार कोई फ़ाइल नहीं भेजी गई। ख़ुद मिलाएँ या छोटी प्रतियाँ चुनें।',
);
const unreadable = bi(
  'A file could not be read for this request. No files were sent this time. Enter the values yourself.',
  'इस अनुरोध के लिए एक फ़ाइल पढ़ी नहीं जा सकी। इस बार कोई फ़ाइल नहीं भेजी गई। मान ख़ुद भरें।',
);
const declined = bi(
  'The app stopped this request before forwarding any files to OpenAI. Continue by hand.',
  'ऐप ने इस बार OpenAI को फ़ाइलें भेजने से पहले अनुरोध रोक दिया। मान ख़ुद भरें।',
);
const uncertain = bi(
  'Sending started, but extraction could not be confirmed. Files may have reached OpenAI. Enter the values yourself.',
  'भेजना शुरू हुआ लेकिन नतीजे की पुष्टि नहीं हुई। फ़ाइलें OpenAI तक पहुँची हो सकती हैं। मान ख़ुद भरें।',
);
const extracted = bi(
  'OpenAI read the files. Check every value against the source. Provider retention rules apply.',
  'OpenAI ने फ़ाइलें पढ़ीं। हर मान मूल रिकॉर्ड से मिलाएँ। सेवा की डेटा रखने की नीति लागू होती है।',
);
const noReadings = bi(
  'OpenAI received the files but returned no readable values. Check the originals by hand. Provider retention rules apply.',
  'OpenAI को फ़ाइलें मिलीं, लेकिन कोई मान पढ़ा नहीं जा सका। मूल रिकॉर्ड ख़ुद जाँचें। सेवा की डेटा रखने की नीति लागू होती है।',
);

async function fileHash(file: File, signal: AbortSignal) {
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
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
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No file data'));
    };
    reader.onerror = () => reject(new Error('File could not be read'));
    reader.onabort = () => reject(signal.reason);
    try {
      reader.readAsDataURL(file);
    } catch (error) {
      signal.removeEventListener('abort', stop);
      reject(error);
    }
  });
}

export interface PreparedCase {
  caseFile: ReturnType<typeof buildManualCase>;
  hashes: FileHashes;
  /** Describes this preparation. Keep earlier attempts separately for the lifetime of the case. */
  transmission: TransmissionState;
  notice: Bilingual;
}

interface Options {
  files: UploadedFiles;
  kind: ManualCaseKind;
  mode: 'local' | 'ai';
  consent: boolean;
  signal: AbortSignal;
  /** Called once after handing the POST to fetch, even if a response never arrives. */
  onDispatch?: () => void;
}

export async function serviceAvailable(signal: AbortSignal): Promise<boolean> {
  const check = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  const response = await fetch('/api/analyze', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    redirect: 'error',
    signal: check,
  });
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    return false;
  }
  const status = await readJson(response.body, 1024, check);
  return !!status && typeof status === 'object' && 'configured' in status && status.configured === true;
}

/** Checking availability, attempting a transfer and confirmed extraction are different events. */
export async function prepareCase({
  files,
  kind,
  mode,
  consent,
  signal,
  onDispatch,
}: Options): Promise<PreparedCase> {
  signal.throwIfAborted();
  if (
    mode !== 'local' &&
    (mode !== 'ai' || consent !== true || kind !== 'wrong-vehicle' || !files.challan || !files.vehicle)
  ) {
    throw new Error('Consent and both source documents are required');
  }
  const selected = selectedUploads(files);
  const hashes: FileHashes = {};
  const finish = (
    notice: Bilingual,
    transmission: TransmissionState = 'none',
    input: ManualCaseInput = {},
  ) => {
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

  for (const [key, file] of selected) {
    if (!(await verifiedFile(file))) throw new Error('Unsupported file');
    signal.throwIfAborted();
    try {
      hashes[key] = await fileHash(file, signal);
    } catch {
      // Some browsers lack Web Crypto. The full manifest marks missing digests explicitly.
    }
    signal.throwIfAborted();
  }
  if (mode === 'local') return finish(localNotice);
  if (!fitsExtractionLimit(files)) return finish(overLimit);

  try {
    if (!(await serviceAvailable(signal))) return finish(noService);
  } catch {
    return finish(noService);
  }

  // A failed local read must never be described as an upload. Read in order
  // and stop at the first failure, before constructing the transfer.
  const documents = [];
  try {
    for (const [role, file] of selected) {
      const data = await fileToDataUrl(file, signal);
      documents.push({ role, name: roleName(role, file.type), type: file.type, data });
    }
  } catch {
    return finish(unreadable);
  }

  signal.throwIfAborted();
  const transferSignal = AbortSignal.any([signal, AbortSignal.timeout(75_000)]);
  let dispatched = false;
  try {
    const transfer = fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent: true, documents }),
      redirect: 'error',
      signal: transferSignal,
    });
    dispatched = true;
    onDispatch?.();
    const response = await transfer;
    const result = await readJson(response.body, 16 * 1024, transferSignal);
    if (result && typeof result === 'object') {
      if (!response.ok && 'upstreamAttempted' in result && result.upstreamAttempted === false) {
        return finish(declined, 'application_route_only');
      }
      if (response.ok && 'extraction' in result && !('code' in result) && !('upstreamAttempted' in result)) {
        const values = validatedExtraction(result.extraction);
        if (values) {
          const hasValues = Object.values(values).some((value) => value !== null && value !== 'Unknown');
          return finish(hasValues ? extracted : noReadings, 'openai_completed', values);
        }
      }
    }
  } catch {
    signal.throwIfAborted();
    if (!dispatched) return finish(noService);
  }
  return finish(uncertain, 'openai_attempted_unconfirmed');
}
