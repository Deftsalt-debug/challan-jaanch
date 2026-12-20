import {
  accepts,
  hasSignature,
  MAX_EXTRACTION_BYTES,
  MAX_FILE_BYTES,
  roleName,
  UPLOAD_ROLES,
  type DocumentType,
  type UploadKey,
} from '../uploads.ts';
import { InputError, readJson } from './json.ts';
export { InputError, readJson } from './json.ts';

export interface DocumentInput {
  type: DocumentType;
  name: string;
  data: string;
}

// Base64 expansion, plus per-file padding, data URL prefixes and the JSON envelope.
export const MAX_BODY_BYTES = Math.ceil(MAX_EXTRACTION_BYTES / 3) * 4 + 8192;

function readDocument(value: unknown, role: UploadKey, remaining: number) {
  if (!value || typeof value !== 'object') throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  const { data, type, role: suppliedRole } = value as Record<string, unknown>;
  if (suppliedRole !== undefined && suppliedRole !== role) throw new InputError('INVALID_ROLE');
  if (typeof type !== 'string' || !accepts(type) || typeof data !== 'string') {
    throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  }
  const prefix = `data:${type};base64,`;
  if (!data.startsWith(prefix)) throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  const encoded = data.slice(prefix.length);
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  const size = (encoded.length / 4) * 3 - padding;
  if (size > MAX_FILE_BYTES || size > remaining) throw new InputError('PAYLOAD_TOO_LARGE', 413);
  if (size < 8 || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(encoded)) {
    throw new InputError('INVALID_DOCUMENT');
  }
  // Only a signature check. The app does not render or execute these documents on the server.
  const bytes = Uint8Array.from(atob(encoded.slice(0, 12)), (ch) => ch.charCodeAt(0));
  if (!hasSignature(type, bytes)) throw new InputError('UNSUPPORTED_DOCUMENT', 415);
  return { size, document: { type, name: roleName(role, type), data } };
}

export async function documentsFrom(request: Request, signal = request.signal): Promise<DocumentInput[]> {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (
    (origin && origin !== new URL(request.url).origin) ||
    (site && !['same-origin', 'none'].includes(site))
  ) {
    throw new InputError('ORIGIN_MISMATCH', 403);
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new InputError('UNSUPPORTED_MEDIA_TYPE', 415);
  }
  const length = request.headers.get('content-length');
  if (length !== null && !/^\d+$/u.test(length)) throw new InputError('BAD_REQUEST');
  if (Number(length) > MAX_BODY_BYTES) throw new InputError('PAYLOAD_TOO_LARGE', 413);
  const data = await readJson(request.body, MAX_BODY_BYTES, signal);
  const payload = data as { documents?: unknown; consent?: unknown } | null;
  const files = payload?.documents;
  if (!Array.isArray(files) || files.length < 2) throw new InputError('MISSING_DOCUMENTS');
  if (files.length > UPLOAD_ROLES.length) throw new InputError('TOO_MANY_DOCUMENTS');
  if (payload?.consent !== true) throw new InputError('CONSENT_REQUIRED', 403);
  let remaining = MAX_EXTRACTION_BYTES;
  return files.map((value, index) => {
    const { document, size } = readDocument(value, UPLOAD_ROLES[index], remaining);
    remaining -= size;
    return document;
  });
}
