export const MAX_FILE_BYTES = 10 * 1024 * 1024;
// JSON and the provider envelope each require a base64 copy. Limit the entire
// transfer independently of the per-file allowance for local review.
export const MAX_EXTRACTION_BYTES = 10 * 1024 * 1024;
export const UPLOAD_ROLES = ['challan', 'vehicle', 'supporting'] as const;
export type UploadKey = (typeof UPLOAD_ROLES)[number];
export type UploadedFiles = Partial<Record<UploadKey, File>>;
export type FileHashes = Partial<Record<UploadKey, string>>;
export type TransmissionState =
  'none' | 'application_route_only' | 'openai_completed' | 'openai_attempted_unconfirmed';

const transmissionRank: Record<TransmissionState, number> = {
  none: 0,
  application_route_only: 1,
  openai_attempted_unconfirmed: 2,
  openai_completed: 3,
};

/** A later local reading cannot undo an earlier transfer in the same case. */
export function mergeTransmission(previous: TransmissionState, next: TransmissionState): TransmissionState {
  return transmissionRank[next] > transmissionRank[previous] ? next : previous;
}

export function selectedUploads(files: UploadedFiles): Array<readonly [UploadKey, File]> {
  return UPLOAD_ROLES.flatMap((key) => (files[key] ? [[key, files[key]] as const] : []));
}

export function fitsExtractionLimit(files: UploadedFiles): boolean {
  return selectedUploads(files).reduce((size, [, file]) => size + file.size, 0) <= MAX_EXTRACTION_BYTES;
}

const formats = {
  'image/jpeg': { extension: 'jpg', prefix: [0xff, 0xd8, 0xff] },
  'image/png': { extension: 'png', prefix: [137, 80, 78, 71, 13, 10, 26, 10] },
  'application/pdf': { extension: 'pdf', prefix: [37, 80, 68, 70, 45] },
} as const;
export type DocumentType = keyof typeof formats;

export function accepts(type: string): type is DocumentType {
  return Object.hasOwn(formats, type);
}

export function hasSignature(type: DocumentType, bytes: Uint8Array): boolean {
  return formats[type].prefix.every((byte, index) => bytes[index] === byte);
}

/** Derive the extension and name independently of the citizen's source filename. */
export function roleName(role: string, type: string): string {
  return accepts(type) ? `${role}.${formats[type].extension}` : role;
}

export function fileIssue(file: File): 'unsupported' | 'empty' | 'large' | null {
  if (!accepts(file.type)) return 'unsupported';
  if (file.size === 0) return 'empty';
  return file.size > MAX_FILE_BYTES ? 'large' : null;
}

export async function verifiedFile(file: File): Promise<boolean> {
  if (fileIssue(file) || !accepts(file.type) || file.size < 8) return false;
  return hasSignature(file.type, new Uint8Array(await file.slice(0, 8).arrayBuffer()));
}
