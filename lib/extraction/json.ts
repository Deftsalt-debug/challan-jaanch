export class InputError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/** Count actual bytes and stop a pending read if the caller leaves or the request times out. */
export async function readJson(
  body: ReadableStream<Uint8Array> | null,
  limit: number,
  signal?: AbortSignal,
): Promise<unknown> {
  if (!body) throw new InputError('BAD_REQUEST');
  const reader = body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    signal?.throwIfAborted();
    // Coalesce tiny chunks before decoding. This keeps the number of strings
    // bounded without allocating a full-size buffer for small requests.
    const bytes = new Uint8Array(Math.min(limit, 64 * 1024));
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const chunks: string[] = [];
    let used = 0;
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw new InputError('PAYLOAD_TOO_LARGE', 413);
      let offset = 0;
      while (offset < value.byteLength) {
        const take = Math.min(bytes.byteLength - used, value.byteLength - offset);
        bytes.set(value.subarray(offset, offset + take), used);
        used += take;
        offset += take;
        if (used === bytes.byteLength) {
          chunks.push(decoder.decode(bytes, { stream: true }));
          used = 0;
        }
      }
    }
    chunks.push(decoder.decode(bytes.subarray(0, used)));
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
