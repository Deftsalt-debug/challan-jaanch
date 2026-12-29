import {
  accepts,
  hasSignature,
  MAX_FILE_BYTES,
  roleName,
  UPLOAD_ROLES,
  type DocumentType,
} from '../uploads.ts';

export interface DocumentInput {
  type: DocumentType;
  name: string;
  data: string;
}

export const MAX_BODY_BYTES = 3 * Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8192;

export class InputError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/** Bound actual bytes even if the sender omits Content-Length or the body is chunked. */
export async function readJson(
  body: ReadableStream<Uint8Array> | null,
  limit: number,
  signal?: AbortSignal,
): Promise<unknown> {
  if (!body) throw new InputError('BAD_REQUEST');
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const chunks: string[] = [];
  let size = 0;
  // Cancelling the reader also settles a pending read if the sender stops mid-upload.
  const cancel = () => void reader.cancel().catch(() => {});
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    signal?.throwIfAborted();
    while (true) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new InputError('PAYLOAD_TOO_LARGE', 413);
      if (value.byteLength) chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return JSON.parse(chunks.join(''));
  } catch (error) {
    cancel();
    if (signal?.aborted) throw new InputError('CANCELLED', 408);
    throw error instanceof InputError ? error : new InputError('BAD_REQUEST');
  } finally {
    signal?.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}

function document(value: unknown, index: number): DocumentInput {
  if (!value || typeof value !== 'object') throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  const { data, type } = value as Record<string, unknown>;
  if (typeof type !== 'string' || !accepts(type) || typeof data !== 'string') {
    throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  }
  const prefix = `data:${type};base64,`;
  if (!data.startsWith(prefix)) throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  const encoded = data.slice(prefix.length);
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  if ((encoded.length / 4) * 3 - padding > MAX_FILE_BYTES) throw new InputError('PAYLOAD_TOO_LARGE', 413);
  if (encoded.length < 12 || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(encoded)) {
    throw new InputError('INVALID_DOCUMENT');
  }
  // Decode only enough to compare the file signature. This is not a malware scan.
  const bytes = Uint8Array.from(atob(encoded.slice(0, 12)), (ch) => ch.charCodeAt(0));
  if (!hasSignature(type, bytes)) throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  return { type, name: roleName(UPLOAD_ROLES[index], type), data };
}

export async function documentsFrom(request: Request): Promise<DocumentInput[]> {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if ((origin && origin !== new URL(request.url).origin) || (site && !['same-origin', 'none'].includes(site))) {
    throw new InputError('ORIGIN_MISMATCH', 403);
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new InputError('UNSUPPORTED_MEDIA_TYPE', 415);
  }
  const length = request.headers.get('content-length');
  if (length !== null && !/^\d+$/u.test(length)) throw new InputError('BAD_REQUEST');
  if (Number(length) > MAX_BODY_BYTES) throw new InputError('PAYLOAD_TOO_LARGE', 413);
  const data = await readJson(request.body, MAX_BODY_BYTES, request.signal);
  const payload = data as { documents?: unknown; consent?: unknown } | null;
  const files = payload?.documents;
  if (!Array.isArray(files) || files.length < 2) throw new InputError('MISSING_DOCUMENTS');
  if (files.length > 3) throw new InputError('TOO_MANY_DOCUMENTS');
  if (payload?.consent !== true) throw new InputError('CONSENT_REQUIRED', 403);
  return files.map(document);
}
