import { documentsFrom, InputError, readJson } from '../../../lib/extraction/input.ts';
import { extractionBody, parseExtraction } from '../../../lib/extraction/provider.ts';

export const runtime = 'edge';

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

const failure = (code: string, status: number, upstreamAttempted = false) =>
  json(
    {
      code,
      upstreamAttempted,
      message: 'Extraction unavailable. Check the files or enter the fields manually.',
    },
    status,
  );

export async function GET() {
  return json({ configured: Boolean(process.env.OPENAI_API_KEY?.trim()) });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return failure('LIVE_EXTRACTION_NOT_CONFIGURED', 503);

  let body: string;
  try {
    const documents = await documentsFrom(request);
    body = JSON.stringify(extractionBody(documents, process.env.OPENAI_MODEL?.trim() || 'gpt-5.6-terra'));
  } catch (error) {
    if (error instanceof InputError) return failure(error.code, error.status);
    return failure('BAD_REQUEST', 400);
  }

  if (request.signal.aborted) return failure('CANCELLED', 408);
  const timeout = AbortSignal.timeout(45_000);
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body,
      redirect: 'error',
      signal: AbortSignal.any([request.signal, timeout]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return failure('EXTRACTION_FAILED', 502, true);
    }
    const extraction = parseExtraction(await readJson(response.body, 512 * 1024));
    if (!extraction) return failure('INVALID_EXTRACTION', 502, true);
    return json({
      extraction,
      processing: 'OpenAI multimodal extraction',
      responseStoredForRetrieval: false,
      retentionNotice:
        'store:false disables retrievable response storage. OpenAI API data controls, including possible abuse-monitoring retention, still apply.',
    });
  } catch (error) {
    if (timeout.aborted) return failure('EXTRACTION_TIMEOUT', 504, true);
    return failure(
      error instanceof InputError ? 'INVALID_UPSTREAM_RESPONSE' : 'EXTRACTION_UNREACHABLE',
      502,
      true,
    );
  }
}
